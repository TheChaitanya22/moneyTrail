package com.chaitanya.moneytrail.dashboard;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DashboardSummaryResponse {
    private String month;
    private BigDecimal totalSpent;
    private BigDecimal totalReceived;
    private BigDecimal netSavings;
    private int totalTransactions;
}
