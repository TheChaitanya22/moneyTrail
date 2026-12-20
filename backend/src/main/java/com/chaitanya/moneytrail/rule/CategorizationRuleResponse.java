package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.category.CategoryResponse;
import com.chaitanya.moneytrail.transaction.PaymentMode;
import com.chaitanya.moneytrail.transaction.TransactionDirection;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CategorizationRuleResponse {
    private UUID id;
    private String ruleName;
    private int priority;
    private RuleMatchType matchType;
    private String matchPattern;
    private UUID accountId;
    private String accountName;
    private TransactionDirection direction;
    private PaymentMode paymentMode;
    private BigDecimal minAmount;
    private BigDecimal maxAmount;
    private RuleConditionLogic conditionLogic;
    private List<RuleCondition> conditions;
    private CategoryResponse targetCategory;
    private String payeeLabel;
    private boolean markAsReimbursement;
    private boolean isActive;
    private Instant createdAt;
    private Instant updatedAt;

    public static CategorizationRuleResponse fromEntity(CategorizationRule rule) {
        return CategorizationRuleResponse.builder()
                .id(rule.getId())
                .ruleName(rule.getRuleName())
                .priority(rule.getPriority())
                .matchType(rule.getMatchType())
                .matchPattern(rule.getMatchPattern())
                .accountId(rule.getAccount() != null ? rule.getAccount().getId() : null)
                .accountName(rule.getAccount() != null ? rule.getAccount().getName() : null)
                .direction(rule.getDirection())
                .paymentMode(rule.getPaymentMode())
                .minAmount(rule.getMinAmount())
                .maxAmount(rule.getMaxAmount())
                .conditionLogic(rule.getConditionLogic() != null ? rule.getConditionLogic() : RuleConditionLogic.ALL)
                .conditions(RuleConditionCodec.decode(rule.getConditionsJson()))
                .targetCategory(CategoryResponse.fromEntity(rule.getTargetCategory()))
                .payeeLabel(rule.getPayeeLabel())
                .markAsReimbursement(rule.isMarkAsReimbursement())
                .isActive(rule.isActive())
                .createdAt(rule.getCreatedAt())
                .updatedAt(rule.getUpdatedAt())
                .build();
    }
}
