package com.chaitanya.moneytrail.transaction;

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
public class TransactionUpdateRequest {
    private UUID categoryId;
    private String payeeName;
    private String userNotes;
    private BigDecimal personalShareAmount;
    private Boolean clearPersonalShare;
    private Boolean isReimbursement;
    private UUID reimbursesTransactionId;
    private Boolean clearReimbursesLink;
}
