package com.chaitanya.moneytrail.rule;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NeedsLabelingGroupResponse {

    private String payeeIdentifier;
    private String samplePayeeName;
    private String sampleVpa;
    private String sampleNotes;
    private int transactionCount;
    private BigDecimal totalAmount;
    private UUID sampleTransactionId;

    // AI / Gemini Suggestion Fields
    private String suggestedCategoryName;
    private UUID suggestedCategoryId;
    private Double confidence;
    private String aiReasoning;
}
