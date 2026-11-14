package com.chaitanya.moneytrail.account;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AccountResponse {
    private UUID id;
    private String name;
    private String bankName;
    private String accountNumberLast4;
    private AccountType accountType;
    private String currency;
    private Instant createdAt;
    private Instant updatedAt;

    public static AccountResponse fromEntity(Account account) {
        return AccountResponse.builder()
                .id(account.getId())
                .name(account.getName())
                .bankName(account.getBankName())
                .accountNumberLast4(account.getAccountNumberLast4())
                .accountType(account.getAccountType())
                .currency(account.getCurrency())
                .createdAt(account.getCreatedAt())
                .updatedAt(account.getUpdatedAt())
                .build();
    }
}
