package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.category.CategoryRepository;
import com.chaitanya.moneytrail.transaction.Transaction;
import com.chaitanya.moneytrail.transaction.TransactionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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

        // Group by VPA if available, else clean payee name, else normalized description
        Map<String, List<Transaction>> grouped = uncategorized.stream().collect(
                Collectors.groupingBy(t -> {
                    if (t.getPayeeVpa() != null && !t.getPayeeVpa().isBlank()) return t.getPayeeVpa().trim().toLowerCase();
                    if (t.getPayeeName() != null && !t.getPayeeName().isBlank()) return t.getPayeeName().trim().toLowerCase();
                    return t.getRawDescription().trim().toLowerCase();
                })
        );

        List<NeedsLabelingGroupResponse> results = new ArrayList<>();

        for (Map.Entry<String, List<Transaction>> entry : grouped.entrySet()) {
            List<Transaction> txns = entry.getValue();
            Transaction sample = txns.get(0);

            BigDecimal totalAmount = txns.stream()
                    .map(Transaction::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            NeedsLabelingGroupResponse group = NeedsLabelingGroupResponse.builder()
                    .payeeIdentifier(entry.getKey())
                    .samplePayeeName(sample.getPayeeName())
                    .sampleVpa(sample.getPayeeVpa())
                    .sampleNotes(sample.getUserNotes())
                    .transactionCount(txns.size())
                    .totalAmount(totalAmount)
                    .sampleTransactionId(sample.getId())
                    .build();

            // Ask Gemini assistant for suggestion (if API key is present)
            Optional<GeminiCategorizationClient.GeminiSuggestion> aiSuggestion = geminiClient.suggestCategory(
                    sample.getPayeeName() != null ? sample.getPayeeName() : sample.getRawDescription(),
                    sample.getUserNotes(),
                    sample.getAmount(),
                    sample.getDirection().name()
            );

            if (aiSuggestion.isPresent()) {
                GeminiCategorizationClient.GeminiSuggestion suggestion = aiSuggestion.get();
                group.setSuggestedCategoryName(suggestion.categoryName());
                group.setConfidence(suggestion.confidence());
                group.setAiReasoning(suggestion.reasoning());

                categoryRepository.findByNameIgnoreCase(suggestion.categoryName())
                        .ifPresent(c -> group.setSuggestedCategoryId(c.getId()));
            }

            results.add(group);
        }

        // Sort by transaction count descending (most frequent unmapped payees first)
        results.sort((a, b) -> Integer.compare(b.getTransactionCount(), a.getTransactionCount()));
        return results;
    }

    @Override
    public int resolveLabeling(ResolveLabelingRequest request) {
        if (request.isCreateRule()) {
            // Auto-create permanent rule
            CategorizationRuleRequest ruleReq = CategorizationRuleRequest.builder()
                    .priority(50) // High priority for explicit user resolutions
                    .matchType(request.getMatchType())
                    .matchPattern(request.getMatchPattern())
                    .targetCategoryId(request.getTargetCategoryId())
                    .payeeLabel(request.getFriendlyPayeeLabel())
                    .isActive(true)
                    .build();

            ruleEngineService.createRule(ruleReq);
        }

        // Apply retroactively across all uncategorized rows
        return ruleEngineService.applyAllRulesRetroactively();
    }
}
