package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.category.CategoryResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CategorizationRuleResponse {
    private UUID id;
    private int priority;
    private RuleMatchType matchType;
    private String matchPattern;
    private CategoryResponse targetCategory;
    private String payeeLabel;
    private boolean isActive;
    private Instant createdAt;
    private Instant updatedAt;

    public static CategorizationRuleResponse fromEntity(CategorizationRule rule) {
        return CategorizationRuleResponse.builder()
                .id(rule.getId())
                .priority(rule.getPriority())
                .matchType(rule.getMatchType())
                .matchPattern(rule.getMatchPattern())
                .targetCategory(CategoryResponse.fromEntity(rule.getTargetCategory()))
                .payeeLabel(rule.getPayeeLabel())
                .isActive(rule.isActive())
                .createdAt(rule.getCreatedAt())
                .updatedAt(rule.getUpdatedAt())
                .build();
    }
}
