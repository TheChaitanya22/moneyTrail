package com.chaitanya.moneytrail.transaction;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TransactionFilter {

    private LocalDate startDate;
    private LocalDate endDate;
    private UUID accountId;
    private UUID categoryId;
    private UUID importBatchId;
    private TransactionDirection direction;
    private PaymentMode paymentMode;
    private String searchQuery;
    private Boolean needsLabeling;
}
