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
public class TopPayeeResponse {
    private String payeeName;
    private BigDecimal totalAmount;
    private int transactionCount;
}
