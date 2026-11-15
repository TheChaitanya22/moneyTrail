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
public class ResolveLabelingRequest {

    @NotNull(message = "Target Category ID is required")
    private UUID targetCategoryId;

    private String friendlyPayeeLabel;

    @NotNull(message = "Match type is required")
    private RuleMatchType matchType;

    @NotBlank(message = "Match pattern is required")
    private String matchPattern;

    @Builder.Default
    private boolean createRule = true;
}
