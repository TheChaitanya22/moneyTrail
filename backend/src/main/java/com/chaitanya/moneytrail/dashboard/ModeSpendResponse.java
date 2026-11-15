package com.chaitanya.moneytrail.dashboard;

import com.chaitanya.moneytrail.transaction.PaymentMode;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ModeSpendResponse {
    private PaymentMode paymentMode;
    private BigDecimal totalAmount;
    private int transactionCount;
    private double percentage;
}
