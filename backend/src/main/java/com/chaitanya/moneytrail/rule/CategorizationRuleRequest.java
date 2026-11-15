package com.chaitanya.moneytrail.rule;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CategorizationRuleRequest {

    @Builder.Default
    private int priority = 100;

    @NotNull(message = "Match type is required")
    private RuleMatchType matchType;

    @NotBlank(message = "Match pattern cannot be blank")
    private String matchPattern;

    @NotNull(message = "Target category ID is required")
    private UUID targetCategoryId;

    private String payeeLabel;

    @Builder.Default
    private boolean isActive = true;
}
