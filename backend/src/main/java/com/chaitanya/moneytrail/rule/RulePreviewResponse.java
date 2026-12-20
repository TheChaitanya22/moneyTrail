package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.transaction.TransactionResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RulePreviewResponse {
    private int totalMatches;
    private int uncategorizedMatches;
    private List<TransactionResponse> sampleTransactions;
}
