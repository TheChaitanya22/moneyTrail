package com.chaitanya.moneytrail.transaction;

import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/transactions")
public class TransactionController {

    private final TransactionService transactionService;

    public TransactionController(TransactionService transactionService) {
        this.transactionService = transactionService;
    }

    @GetMapping
    public ResponseEntity<Page<TransactionResponse>> getTransactions(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) UUID importBatchId,
            @RequestParam(required = false) TransactionDirection direction,
            @RequestParam(required = false) PaymentMode paymentMode,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Boolean needsLabeling,
            @PageableDefault(size = 20, sort = "transactionDate", direction = Sort.Direction.DESC) Pageable pageable) {

        TransactionFilter filter = TransactionFilter.builder()
                .startDate(startDate)
                .endDate(endDate)
                .accountId(accountId)
                .categoryId(categoryId)
                .importBatchId(importBatchId)
                .direction(direction)
                .paymentMode(paymentMode)
                .searchQuery(search)
                .needsLabeling(needsLabeling)
                .build();

        return ResponseEntity.ok(transactionService.searchTransactions(filter, pageable));
    }

    @GetMapping("/{id}")
    public ResponseEntity<TransactionResponse> getTransactionById(@PathVariable UUID id) {
        return ResponseEntity.ok(transactionService.getTransactionById(id));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<TransactionResponse> updateTransaction(
            @PathVariable UUID id,
            @RequestBody TransactionUpdateRequest request) {
        return ResponseEntity.ok(transactionService.updateTransaction(id, request));
    }

    @PostMapping("/bulk-categorize")
    public ResponseEntity<Map<String, Object>> bulkCategorize(@Valid @RequestBody BulkCategorizeRequest request) {
        int updated = transactionService.bulkCategorize(request);
        return ResponseEntity.ok(Map.of("updatedCount", updated, "message", "Categorized " + updated + " transactions."));
    }
}
