package com.chaitanya.moneytrail.statement;

import com.chaitanya.moneytrail.transaction.PaymentMode;
import com.chaitanya.moneytrail.transaction.TransactionDirection;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ImportPreviewRow {

    private int rowNumber;
    private LocalDate transactionDate;
    private String rawDescription;
    private String cleanDescription;
    private BigDecimal amount;
    private TransactionDirection direction;
    private BigDecimal balanceAfter;
    private PaymentMode paymentMode;

    // Extracted UPI fields
    private String upiRefNumber;
    private String payeeVpa;
    private String payeeName;
    private String userRemark;

    // Deduplication check result
    private String dedupeHash;
    private boolean isDuplicate;

    // Running-balance reconciliation result (when Balance column is present)
    private boolean balanceMismatch;
    private BigDecimal expectedBalance;
}
