package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.transaction.PaymentMode;
import com.chaitanya.moneytrail.transaction.TransactionDirection;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CategorizationRuleRequest {

    private String ruleName;

    @Builder.Default
    private int priority = 100;

    // Optional legacy flat fields (auto-derived if using flexible conditions)
    private RuleMatchType matchType;
    private String matchPattern;

    // Flexible scope filters
    private UUID accountId;
    private TransactionDirection direction;
    private PaymentMode paymentMode;
    private BigDecimal minAmount;
    private BigDecimal maxAmount;

    @Builder.Default
    private RuleConditionLogic conditionLogic = RuleConditionLogic.ALL;

    private List<RuleCondition> conditions;

    @NotNull(message = "Target category ID is required")
    private UUID targetCategoryId;

    private String payeeLabel;

    @Builder.Default
    private boolean markAsReimbursement = false;

    @Builder.Default
    private boolean isActive = true;

    @Builder.Default
    private boolean overwriteExisting = false;
}
