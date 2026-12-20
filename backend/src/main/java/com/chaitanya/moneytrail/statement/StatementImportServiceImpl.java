package com.chaitanya.moneytrail.statement;

import com.chaitanya.moneytrail.account.Account;
import com.chaitanya.moneytrail.account.AccountRepository;
import com.chaitanya.moneytrail.rule.RuleEngineService;
import com.chaitanya.moneytrail.statement.upi.ParsedUpiInfo;
import com.chaitanya.moneytrail.statement.upi.UpiNarrationParser;
import com.chaitanya.moneytrail.statement.upi.UpiParserFactory;
import com.chaitanya.moneytrail.transaction.PaymentMode;
import com.chaitanya.moneytrail.transaction.PaymentModeClassifier;
import com.chaitanya.moneytrail.transaction.Transaction;
import com.chaitanya.moneytrail.transaction.TransactionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@Service
@Transactional
public class StatementImportServiceImpl implements StatementImportService {

    private final StatementParserService parserService;
    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final ImportBatchRepository importBatchRepository;
    private final UpiParserFactory upiParserFactory;
    private final PaymentModeClassifier paymentModeClassifier;
    private final DeduplicationService deduplicationService;
    private final RuleEngineService ruleEngineService;
    private final com.chaitanya.moneytrail.rule.CategorizationRuleRepository ruleRepository;

    public StatementImportServiceImpl(StatementParserService parserService,
                                      AccountRepository accountRepository,
                                      TransactionRepository transactionRepository,
                                      ImportBatchRepository importBatchRepository,
                                      UpiParserFactory upiParserFactory,
                                      PaymentModeClassifier paymentModeClassifier,
                                      DeduplicationService deduplicationService,
                                      RuleEngineService ruleEngineService,
                                      com.chaitanya.moneytrail.rule.CategorizationRuleRepository ruleRepository) {
        this.parserService = parserService;
        this.accountRepository = accountRepository;
        this.transactionRepository = transactionRepository;
        this.importBatchRepository = importBatchRepository;
        this.upiParserFactory = upiParserFactory;
        this.paymentModeClassifier = paymentModeClassifier;
        this.deduplicationService = deduplicationService;
        this.ruleEngineService = ruleEngineService;
        this.ruleRepository = ruleRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<String> inspectHeaders(MultipartFile file) throws Exception {
        return parserService.inspectHeaders(file);
    }

    record PreparedRow(
            StatementParserService.RawParsedRow raw,
            PaymentMode mode,
            String rrn,
            String vpa,
            String payee,
            String remark,
            String dedupeHash,
            boolean isDuplicate
    ) {}

    private List<PreparedRow> prepareRows(Account account, List<StatementParserService.RawParsedRow> rawRows) {
        UpiNarrationParser upiParser = upiParserFactory.getParser(account.getBankName());
        List<PreparedRow> prepared = new ArrayList<>(rawRows.size());
        Map<String, Integer> nonRrnOccurrences = new HashMap<>();
        Set<String> seenHashesInBatch = new HashSet<>();

        for (StatementParserService.RawParsedRow raw : rawRows) {
            PaymentMode mode = paymentModeClassifier.classify(raw.description());
            Optional<ParsedUpiInfo> upiInfo = upiParser.parse(raw.description());

            String rrn = upiInfo.map(ParsedUpiInfo::getUpiRefNumber).orElse(null);
            String vpa = upiInfo.map(ParsedUpiInfo::getPayeeVpa).orElse(null);
            String payee = upiInfo.map(ParsedUpiInfo::getPayeeName).orElse(null);
            String remark = upiInfo.map(ParsedUpiInfo::getUserRemark).orElse(null);

            int occurrence = 1;
            if (rrn == null) {
                String key = raw.date() + "|" + raw.amount().toPlainString() + "|" + raw.direction() + "|" + raw.description().trim().toLowerCase();
                occurrence = nonRrnOccurrences.merge(key, 1, Integer::sum);
            }

            String dedupeHash = deduplicationService.computeDedupeHash(
                    account.getId(),
                    raw.date(),
                    raw.amount(),
                    raw.direction(),
                    rrn != null ? rrn : raw.description(),
                    occurrence
            );

            boolean isDuplicate = !seenHashesInBatch.add(dedupeHash) || transactionRepository.existsByDedupeHash(dedupeHash);
            prepared.add(new PreparedRow(raw, mode, rrn, vpa, payee, remark, dedupeHash, isDuplicate));
        }

        return prepared;
    }

    @Override
    @Transactional(readOnly = true)
    public ImportPreviewResponse previewImport(UUID accountId, MultipartFile file, AccountMappingRequest mapping) throws Exception {
        Account account = getAccount(accountId);
        List<StatementParserService.RawParsedRow> rawRows = parserService.parseStatement(file, mapping);
        List<PreparedRow> prepared = prepareRows(account, rawRows);

        BalanceReconciliationResult reconciliation = reconcileBalances(prepared);

        List<ImportPreviewRow> previewRows = new ArrayList<>();
        int duplicateCount = 0;

        for (int i = 0; i < prepared.size(); i++) {
            PreparedRow row = prepared.get(i);
            if (row.isDuplicate()) {
                duplicateCount++;
            }
            if (previewRows.size() < 10) {
                java.math.BigDecimal expected = reconciliation.expectedByIndex().get(i);
                previewRows.add(ImportPreviewRow.builder()
                        .rowNumber(row.raw().rowNumber())
                        .transactionDate(row.raw().date())
                        .rawDescription(row.raw().description())
                        .amount(row.raw().amount())
                        .direction(row.raw().direction())
                        .balanceAfter(row.raw().balanceAfter())
                        .paymentMode(row.mode())
                        .upiRefNumber(row.rrn())
                        .payeeVpa(row.vpa())
                        .payeeName(row.payee())
                        .userRemark(row.remark())
                        .dedupeHash(row.dedupeHash())
                        .isDuplicate(row.isDuplicate())
                        .balanceMismatch(expected != null)
                        .expectedBalance(expected)
                        .build());
            }
        }

        return ImportPreviewResponse.builder()
                .totalRowsDetected(prepared.size())
                .newRowsCount(prepared.size() - duplicateCount)
                .duplicateRowsCount(duplicateCount)
                .balanceCheckAvailable(reconciliation.available())
                .balanceMismatchCount(reconciliation.mismatchCount())
                .previewRows(previewRows)
                .build();
    }

    record BalanceReconciliationResult(boolean available, int mismatchCount, Map<Integer, java.math.BigDecimal> expectedByIndex) {}

    /**
     * Checks running balance consistency across statement rows when Balance(INR) is provided.
     * Detects both chronological (oldest-first) and reverse-chronological (newest-first) order.
     */
    static BalanceReconciliationResult reconcileBalances(List<PreparedRow> rows) {
        List<Integer> withBalanceIdx = new ArrayList<>();
        for (int i = 0; i < rows.size(); i++) {
            if (rows.get(i).raw().balanceAfter() != null) {
                withBalanceIdx.add(i);
            }
        }
        if (withBalanceIdx.size() < 2) {
            return new BalanceReconciliationResult(false, 0, Map.of());
        }

        PreparedRow first = rows.get(withBalanceIdx.get(0));
        PreparedRow last = rows.get(withBalanceIdx.get(withBalanceIdx.size() - 1));
        boolean reverseChronological = first.raw().date() != null && last.raw().date() != null
                && first.raw().date().isAfter(last.raw().date());

        if (reverseChronological) {
            Collections.reverse(withBalanceIdx);
        }

        Map<Integer, java.math.BigDecimal> mismatches = new HashMap<>();
        java.math.BigDecimal tolerance = new java.math.BigDecimal("0.02");

        for (int k = 1; k < withBalanceIdx.size(); k++) {
            int prevIdx = withBalanceIdx.get(k - 1);
            int currIdx = withBalanceIdx.get(k);
            StatementParserService.RawParsedRow prev = rows.get(prevIdx).raw();
            StatementParserService.RawParsedRow curr = rows.get(currIdx).raw();

            java.math.BigDecimal delta = curr.direction() == com.chaitanya.moneytrail.transaction.TransactionDirection.CREDIT
                    ? curr.amount()
                    : curr.amount().negate();
            java.math.BigDecimal expected = prev.balanceAfter().add(delta);
            if (expected.subtract(curr.balanceAfter()).abs().compareTo(tolerance) > 0) {
                mismatches.put(currIdx, expected);
            }
        }

        return new BalanceReconciliationResult(true, mismatches.size(), mismatches);
    }

    @Override
    public ImportConfirmResponse confirmImport(UUID accountId, MultipartFile file, AccountMappingRequest mapping) throws Exception {
        Account account = getAccount(accountId);
        List<StatementParserService.RawParsedRow> rawRows = parserService.parseStatement(file, mapping);
        List<PreparedRow> prepared = prepareRows(account, rawRows);

        ImportBatch batch = ImportBatch.builder()
                .account(account)
                .fileName(file.getOriginalFilename() != null ? file.getOriginalFilename() : "statement.csv")
                .totalRows(rawRows.size())
                .build();

        batch = importBatchRepository.save(batch);

        List<Transaction> transactionsToSave = new ArrayList<>();
        int duplicateCount = 0;
        java.time.LocalDate minDate = null;
        java.time.LocalDate maxDate = null;

        List<com.chaitanya.moneytrail.rule.CategorizationRule> activeRules =
                ruleRepository.findByIsActiveTrueOrderByPriorityAsc();

        for (PreparedRow row : prepared) {
            if (row.raw().date() != null) {
                minDate = (minDate == null || row.raw().date().isBefore(minDate)) ? row.raw().date() : minDate;
                maxDate = (maxDate == null || row.raw().date().isAfter(maxDate)) ? row.raw().date() : maxDate;
            }
            if (row.isDuplicate()) {
                duplicateCount++;
                continue;
            }

            Transaction txn = Transaction.builder()
                    .account(account)
                    .importBatch(batch)
                    .transactionDate(row.raw().date())
                    .rawDescription(row.raw().description())
                    .amount(row.raw().amount())
                    .direction(row.raw().direction())
                    .balanceAfter(row.raw().balanceAfter())
                    .paymentMode(row.mode())
                    .upiRefNumber(row.rrn())
                    .payeeVpa(row.vpa())
                    .payeeName(row.payee())
                    .userNotes(row.remark())
                    .dedupeHash(row.dedupeHash())
                    .build();

            Optional<RuleEngineService.CategorizationResult> match =
                    ruleEngineService.evaluateTransaction(txn, activeRules);

            if (match.isPresent()) {
                txn.setCategory(match.get().category());
                if (match.get().friendlyPayeeLabel() != null && !match.get().friendlyPayeeLabel().isBlank()) {
                    txn.setPayeeName(match.get().friendlyPayeeLabel());
                }
                if (match.get().markAsReimbursement() && txn.getDirection() == com.chaitanya.moneytrail.transaction.TransactionDirection.CREDIT) {
                    txn.setReimbursement(true);
                }
                txn.setCategorized(true);
            } else {
                txn.setCategorized(false);
            }

            transactionsToSave.add(txn);
        }

        if (!transactionsToSave.isEmpty()) {
            transactionRepository.saveAll(transactionsToSave);
        }

        batch.setImportedRows(transactionsToSave.size());
        batch.setDuplicateRows(duplicateCount);
        batch.setStartDate(minDate);
        batch.setEndDate(maxDate);
        importBatchRepository.save(batch);

        return ImportConfirmResponse.builder()
                .batchId(batch.getId())
                .fileName(batch.getFileName())
                .totalRows(rawRows.size())
                .importedRows(transactionsToSave.size())
                .duplicateRows(duplicateCount)
                .message(String.format("Successfully imported %d transactions (%d duplicates skipped).",
                        transactionsToSave.size(), duplicateCount))
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ImportBatchResponse> getImportBatches(UUID accountId) {
        List<ImportBatch> batches = accountId != null
                ? importBatchRepository.findByAccountIdOrderByImportedAtDesc(accountId)
                : importBatchRepository.findAllByOrderByImportedAtDesc();

        if (batches.isEmpty()) {
            return List.of();
        }

        List<UUID> batchIds = batches.stream().map(ImportBatch::getId).toList();
        Map<UUID, Long> counts = new HashMap<>();
        for (Object[] row : transactionRepository.countByImportBatchIds(batchIds)) {
            if (row[0] instanceof UUID id && row[1] instanceof Number cnt) {
                counts.put(id, cnt.longValue());
            }
        }

        return batches.stream()
                .map(b -> ImportBatchResponse.fromEntity(b, counts.getOrDefault(b.getId(), 0L)))
                .toList();
    }

    @Override
    public UndoBatchResponse undoImportBatch(UUID batchId) {
        ImportBatch batch = importBatchRepository.findById(batchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Import batch not found: " + batchId));

        String fileName = batch.getFileName();
        transactionRepository.clearReimbursesReferencesForBatch(batchId);
        int deleted = transactionRepository.deleteByImportBatchId(batchId);
        importBatchRepository.delete(batch);

        return UndoBatchResponse.builder()
                .batchId(batchId)
                .fileName(fileName)
                .deletedTransactions(deleted)
                .message("Rolled back '" + fileName + "' and removed " + deleted + " transactions.")
                .build();
    }

    private Account getAccount(UUID accountId) {
        return accountRepository.findById(accountId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found: " + accountId));
    }
}
