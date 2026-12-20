package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.transaction.Transaction;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RuleEngineService {

    record CategorizationResult(Category category, String friendlyPayeeLabel, UUID matchedRuleId, boolean markAsReimbursement) {
        public CategorizationResult(Category category, String friendlyPayeeLabel, UUID matchedRuleId) {
            this(category, friendlyPayeeLabel, matchedRuleId, false);
        }
    }

    List<CategorizationRuleResponse> getAllRules();

    CategorizationRuleResponse createRule(CategorizationRuleRequest request);

    CategorizationRuleResponse updateRule(UUID id, CategorizationRuleRequest request);

    void deleteRule(UUID id);

    RulePreviewResponse previewRule(CategorizationRuleRequest request);

    Optional<CategorizationResult> evaluateTransaction(Transaction transaction, List<CategorizationRule> activeRules);

    int applyRuleRetroactively(UUID ruleId);

    int applyRuleRetroactively(UUID ruleId, boolean includeCategorized);

    int applyAllRulesRetroactively();

    int applyAllRulesRetroactively(boolean includeCategorized);
}
