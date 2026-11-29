package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.category.CategoryRepository;
import com.chaitanya.moneytrail.transaction.Transaction;
import com.chaitanya.moneytrail.transaction.TransactionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional
public class LabelingQueueServiceImpl implements LabelingQueueService {

    private final TransactionRepository transactionRepository;
    private final CategoryRepository categoryRepository;
    private final RuleEngineService ruleEngineService;
    private final GeminiCategorizationClient geminiClient;

    public LabelingQueueServiceImpl(TransactionRepository transactionRepository,
                                    CategoryRepository categoryRepository,
                                    RuleEngineService ruleEngineService,
                                    GeminiCategorizationClient geminiClient) {
        this.transactionRepository = transactionRepository;
        this.categoryRepository = categoryRepository;
        this.ruleEngineService = ruleEngineService;
        this.geminiClient = geminiClient;
    }

    @Override
    @Transactional(readOnly = true)
    public List<NeedsLabelingGroupResponse> getNeedsLabelingQueue() {
        List<Transaction> uncategorized = transactionRepository.findByIsCategorizedFalse();
        if (uncategorized.isEmpty()) {
            return Collections.emptyList();
        }

        Map<String, List<Transaction>> grouped = groupByPayeeIdentifier(uncategorized);
        List<NeedsLabelingGroupResponse> results = new ArrayList<>();

        for (Map.Entry<String, List<Transaction>> entry : grouped.entrySet()) {
            List<Transaction> txns = entry.getValue();
            Transaction sample = txns.get(0);

            BigDecimal totalAmount = txns.stream()
                    .map(Transaction::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            results.add(NeedsLabelingGroupResponse.builder()
                    .payeeIdentifier(entry.getKey())
                    .samplePayeeName(sample.getPayeeName())
                    .sampleVpa(sample.getPayeeVpa())
                    .sampleNotes(sample.getUserNotes())
                    .transactionCount(txns.size())
                    .totalAmount(totalAmount)
                    .sampleTransactionId(sample.getId())
                    .build());
        }

        results.sort((a, b) -> Integer.compare(b.getTransactionCount(), a.getTransactionCount()));
        return results;
    }

    @Override
    public Map<String, GeminiCategorizationClient.GeminiSuggestion> suggestWithAi() {
        List<Transaction> uncategorized = transactionRepository.findByIsCategorizedFalse();
        if (uncategorized.isEmpty()) {
            return Collections.emptyMap();
        }

        List<String> categoryNames = categoryRepository.findAll().stream()
                .map(Category::getName)
                .toList();

        Map<String, List<Transaction>> grouped = groupByPayeeIdentifier(uncategorized);
        List<GeminiCategorizationClient.SanitizedBatchItem> batchItems = grouped.entrySet().stream()
                .sorted((a, b) -> Integer.compare(b.getValue().size(), a.getValue().size()))
                .limit(20)
                .map(entry -> {
                    Transaction sample = entry.getValue().get(0);
                    String safePayee = sample.getPayeeName() != null && !sample.getPayeeName().isBlank()
                            ? sample.getPayeeName()
                            : GeminiCategorizationClient.sanitizeText(sample.getRawDescription());
                    return new GeminiCategorizationClient.SanitizedBatchItem(
                            entry.getKey(),
                            safePayee,
                            sample.getUserNotes(),
                            sample.getAmount(),
                            sample.getDirection().name()
                    );
                })
                .toList();

        return geminiClient.suggestCategoriesBatch(batchItems, categoryNames);
    }

    @Override
    public int resolveLabeling(ResolveLabelingRequest request) {
        if (request.isCreateRule()) {
            CategorizationRuleRequest ruleReq = CategorizationRuleRequest.builder()
                    .priority(50)
                    .matchType(request.getMatchType())
                    .matchPattern(request.getMatchPattern())
                    .targetCategoryId(request.getTargetCategoryId())
                    .payeeLabel(request.getFriendlyPayeeLabel())
                    .isActive(true)
                    .build();

            // createRule already calls applyRuleRetroactively(saved.getId())
            ruleEngineService.createRule(ruleReq);
            return ruleEngineService.applyAllRulesRetroactively();
        }

        // One-off labeling without creating a persistent rule
        Category category = categoryRepository.findById(request.getTargetCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
        String patternLower = request.getMatchPattern().trim().toLowerCase();

        List<Transaction> uncategorized = transactionRepository.findByIsCategorizedFalse();
        List<Transaction> updated = new ArrayList<>();
        for (Transaction txn : uncategorized) {
            boolean matches = (txn.getPayeeVpa() != null && txn.getPayeeVpa().trim().equalsIgnoreCase(patternLower))
                    || (txn.getPayeeName() != null && txn.getPayeeName().toLowerCase().contains(patternLower))
                    || (txn.getRawDescription() != null && txn.getRawDescription().toLowerCase().contains(patternLower));
            if (matches) {
                txn.setCategory(category);
                if (request.getFriendlyPayeeLabel() != null && !request.getFriendlyPayeeLabel().isBlank()) {
                    txn.setPayeeName(request.getFriendlyPayeeLabel().trim());
                }
                txn.setCategorized(true);
                updated.add(txn);
            }
        }
        if (!updated.isEmpty()) {
            transactionRepository.saveAll(updated);
        }
        return updated.size();
    }

    private Map<String, List<Transaction>> groupByPayeeIdentifier(List<Transaction> uncategorized) {
        return uncategorized.stream().collect(
                Collectors.groupingBy(t -> {
                    if (t.getPayeeVpa() != null && !t.getPayeeVpa().isBlank()) return t.getPayeeVpa().trim().toLowerCase();
                    if (t.getPayeeName() != null && !t.getPayeeName().isBlank()) return t.getPayeeName().trim().toLowerCase();
                    return t.getRawDescription().trim().toLowerCase();
                })
        );
    }
}
