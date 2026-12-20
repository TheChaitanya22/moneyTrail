package com.chaitanya.moneytrail.statement;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ImportPreviewResponse {

    private int totalRowsDetected;
    private int newRowsCount;
    private int duplicateRowsCount;
    private boolean balanceCheckAvailable;
    private int balanceMismatchCount;
    private List<ImportPreviewRow> previewRows; // First 10 rows for user inspection
}
