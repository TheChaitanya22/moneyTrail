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

    @Override
    @Transactional(readOnly = true)
    public ImportPreviewResponse previewImport(UUID accountId, MultipartFile file, AccountMappingRequest mapping) throws Exception {
        Account account = getAccount(accountId);
        UpiNarrationParser upiParser = upiParserFactory.getParser(account.getBankName());

        List<StatementParserService.RawParsedRow> rawRows = parserService.parseStatement(file, mapping);

        List<ImportPreviewRow> previewRows = new ArrayList<>();
        int duplicateCount = 0;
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
            if (isDuplicate) {
                duplicateCount++;
            }

            // Only add the first 10 rows to preview payload for fast network transmission
            if (previewRows.size() < 10) {
                previewRows.add(ImportPreviewRow.builder()
                        .rowNumber(raw.rowNumber())
                        .transactionDate(raw.date())
                        .rawDescription(raw.description())
                        .amount(raw.amount())
                        .direction(raw.direction())
                        .balanceAfter(raw.balanceAfter())
                        .paymentMode(mode)
                        .upiRefNumber(rrn)
                        .payeeVpa(vpa)
                        .payeeName(payee)
                        .userRemark(remark)
                        .dedupeHash(dedupeHash)
                        .isDuplicate(isDuplicate)
                        .build());
            }
        }

        int totalDetected = rawRows.size();
        int newRows = totalDetected - duplicateCount;

        return ImportPreviewResponse.builder()
                .totalRowsDetected(totalDetected)
                .newRowsCount(newRows)
                .duplicateRowsCount(duplicateCount)
                .previewRows(previewRows)
                .build();
    }

    @Override
    public ImportConfirmResponse confirmImport(UUID accountId, MultipartFile file, AccountMappingRequest mapping) throws Exception {
        Account account = getAccount(accountId);
        UpiNarrationParser upiParser = upiParserFactory.getParser(account.getBankName());

        List<StatementParserService.RawParsedRow> rawRows = parserService.parseStatement(file, mapping);

        ImportBatch batch = ImportBatch.builder()
                .account(account)
                .fileName(file.getOriginalFilename() != null ? file.getOriginalFilename() : "statement.csv")
                .totalRows(rawRows.size())
                .build();

        batch = importBatchRepository.save(batch);

        List<Transaction> transactionsToSave = new ArrayList<>();
        int duplicateCount = 0;
        Map<String, Integer> nonRrnOccurrences = new HashMap<>();
        Set<String> seenHashesInBatch = new HashSet<>();

        List<com.chaitanya.moneytrail.rule.CategorizationRule> activeRules =
                ruleRepository.findByIsActiveTrueOrderByPriorityAsc();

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

            if (!seenHashesInBatch.add(dedupeHash) || transactionRepository.existsByDedupeHash(dedupeHash)) {
                duplicateCount++;
                continue; // Skip duplicate!
            }

            Transaction txn = Transaction.builder()
                    .account(account)
                    .importBatch(batch)
                    .transactionDate(raw.date())
                    .rawDescription(raw.description())
                    .amount(raw.amount())
                    .direction(raw.direction())
                    .balanceAfter(raw.balanceAfter())
                    .paymentMode(mode)
                    .upiRefNumber(rrn)
                    .payeeVpa(vpa)
                    .payeeName(payee)
                    .userNotes(remark)
                    .dedupeHash(dedupeHash)
                    .build();

            // Run Rule Engine
            Optional<RuleEngineService.CategorizationResult> match =
                    ruleEngineService.evaluateTransaction(txn, activeRules);

            if (match.isPresent()) {
                txn.setCategory(match.get().category());
                if (match.get().friendlyPayeeLabel() != null && !match.get().friendlyPayeeLabel().isBlank()) {
                    txn.setPayeeName(match.get().friendlyPayeeLabel());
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

    private Account getAccount(UUID accountId) {
        return accountRepository.findById(accountId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found: " + accountId));
    }
}
