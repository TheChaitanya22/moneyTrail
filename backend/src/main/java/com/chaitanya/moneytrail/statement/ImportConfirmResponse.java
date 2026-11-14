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
public class ImportConfirmResponse {

    private UUID batchId;
    private String fileName;
    private int totalRows;
    private int importedRows;
    private int duplicateRows;
    private String message;
}
