package com.chaitanya.moneytrail.transaction;

import com.chaitanya.moneytrail.category.CategoryResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TransactionResponse {
    private UUID id;
    private UUID accountId;
    private String accountName;
    private String bankName;
    private LocalDate transactionDate;
    private LocalDate valueDate;
    private String rawDescription;
    private String cleanDescription;
    private BigDecimal amount;
    private TransactionDirection direction;
    private BigDecimal balanceAfter;
    private PaymentMode paymentMode;
    private String upiRefNumber;
    private String payeeVpa;
    private String payeeName;
    private CategoryResponse category;
    private String userNotes;
    private boolean isCategorized;
    private String dedupeHash;
    private Instant createdAt;

    public static TransactionResponse fromEntity(Transaction t) {
        return TransactionResponse.builder()
                .id(t.getId())
                .accountId(t.getAccount().getId())
                .accountName(t.getAccount().getName())
                .bankName(t.getAccount().getBankName())
                .transactionDate(t.getTransactionDate())
                .valueDate(t.getValueDate())
                .rawDescription(t.getRawDescription())
                .cleanDescription(t.getCleanDescription())
                .amount(t.getAmount())
                .direction(t.getDirection())
                .balanceAfter(t.getBalanceAfter())
                .paymentMode(t.getPaymentMode())
                .upiRefNumber(t.getUpiRefNumber())
                .payeeVpa(t.getPayeeVpa())
                .payeeName(t.getPayeeName())
                .category(t.getCategory() != null ? CategoryResponse.fromEntity(t.getCategory()) : null)
                .userNotes(t.getUserNotes())
                .isCategorized(t.isCategorized())
                .dedupeHash(t.getDedupeHash())
                .createdAt(t.getCreatedAt())
                .build();
    }
}
