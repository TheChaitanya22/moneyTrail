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
    private BigDecimal grossSpent;
    private BigDecimal reimbursedTotal;
    private BigDecimal pendingSplitTotal;
    private BigDecimal totalReceived;
    private BigDecimal netSavings;
    private double savingsRate;
    private int totalTransactions;
}
