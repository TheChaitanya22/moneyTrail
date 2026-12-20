package com.chaitanya.moneytrail.statement;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/imports")
public class StatementImportController {

    private final StatementImportService statementImportService;
    private final ObjectMapper objectMapper;

    public StatementImportController(StatementImportService statementImportService,
                                     ObjectMapper objectMapper) {
        this.statementImportService = statementImportService;
        this.objectMapper = objectMapper;
    }

    @PostMapping("/inspect")
    public ResponseEntity<List<String>> inspectFile(@RequestParam("file") MultipartFile file) throws Exception {
        return ResponseEntity.ok(statementImportService.inspectHeaders(file));
    }

    @PostMapping("/preview")
    public ResponseEntity<ImportPreviewResponse> previewImport(
            @RequestParam("accountId") UUID accountId,
            @RequestParam("file") MultipartFile file,
            @RequestParam("mapping") String mappingJson) throws Exception {

        AccountMappingRequest mapping = objectMapper.readValue(mappingJson, AccountMappingRequest.class);
        return ResponseEntity.ok(statementImportService.previewImport(accountId, file, mapping));
    }

    @PostMapping("/confirm")
    public ResponseEntity<ImportConfirmResponse> confirmImport(
            @RequestParam("accountId") UUID accountId,
            @RequestParam("file") MultipartFile file,
            @RequestParam("mapping") String mappingJson) throws Exception {

        AccountMappingRequest mapping = objectMapper.readValue(mappingJson, AccountMappingRequest.class);
        return ResponseEntity.ok(statementImportService.confirmImport(accountId, file, mapping));
    }

    @GetMapping("/batches")
    public ResponseEntity<List<ImportBatchResponse>> getImportBatches(
            @RequestParam(required = false) UUID accountId) {
        return ResponseEntity.ok(statementImportService.getImportBatches(accountId));
    }

    @DeleteMapping("/batches/{batchId}")
    public ResponseEntity<UndoBatchResponse> undoImportBatch(@PathVariable UUID batchId) {
        return ResponseEntity.ok(statementImportService.undoImportBatch(batchId));
    }
}
