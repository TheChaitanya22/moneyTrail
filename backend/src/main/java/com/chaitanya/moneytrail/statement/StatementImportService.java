package com.chaitanya.moneytrail.statement;

import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

public interface StatementImportService {

    List<String> inspectHeaders(MultipartFile file) throws Exception;

    ImportPreviewResponse previewImport(UUID accountId, MultipartFile file, AccountMappingRequest mapping) throws Exception;

    ImportConfirmResponse confirmImport(UUID accountId, MultipartFile file, AccountMappingRequest mapping) throws Exception;

    List<ImportBatchResponse> getImportBatches(UUID accountId);

    UndoBatchResponse undoImportBatch(UUID batchId);
}
