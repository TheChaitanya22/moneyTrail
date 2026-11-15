package com.chaitanya.moneytrail.dashboard;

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
public class AccountSpendResponse {
    private UUID accountId;
    private String accountName;
    private String bankName;
    private BigDecimal totalSpent;
    private int transactionCount;
}
