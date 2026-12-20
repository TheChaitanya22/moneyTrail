package com.chaitanya.moneytrail.statement;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ImportBatchResponse {
    private UUID id;
    private UUID accountId;
    private String accountName;
    private String bankName;
    private String accountNumberLast4;
    private String fileName;
    private int totalRows;
    private int importedRows;
    private int duplicateRows;
    private long activeTransactionCount;
    private LocalDate startDate;
    private LocalDate endDate;
    private Instant importedAt;

    public static ImportBatchResponse fromEntity(ImportBatch b, long activeCount) {
        return ImportBatchResponse.builder()
                .id(b.getId())
                .accountId(b.getAccount().getId())
                .accountName(b.getAccount().getName())
                .bankName(b.getAccount().getBankName())
                .accountNumberLast4(b.getAccount().getAccountNumberLast4())
                .fileName(b.getFileName())
                .totalRows(b.getTotalRows())
                .importedRows(b.getImportedRows())
                .duplicateRows(b.getDuplicateRows())
                .activeTransactionCount(activeCount)
                .startDate(b.getStartDate())
                .endDate(b.getEndDate())
                .importedAt(b.getImportedAt())
                .build();
    }
}
