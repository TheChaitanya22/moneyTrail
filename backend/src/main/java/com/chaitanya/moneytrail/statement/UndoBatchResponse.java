package com.chaitanya.moneytrail.statement;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UndoBatchResponse {
    private UUID batchId;
    private String fileName;
    private int deletedTransactions;
    private String message;
}
