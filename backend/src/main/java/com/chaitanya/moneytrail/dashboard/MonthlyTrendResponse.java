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
public class MonthlyTrendResponse {
    private String month; // e.g. "2026-06", "2026-07"
    private BigDecimal spent;
    private BigDecimal received;
    private BigDecimal netSavings;
}
