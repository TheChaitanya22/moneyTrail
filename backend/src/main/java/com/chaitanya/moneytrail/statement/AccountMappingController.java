package com.chaitanya.moneytrail.statement;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/accounts/{accountId}/mapping")
public class AccountMappingController {

    private final AccountMappingService accountMappingService;

    public AccountMappingController(AccountMappingService accountMappingService) {
        this.accountMappingService = accountMappingService;
    }

    @GetMapping
    public ResponseEntity<AccountMappingResponse> getMapping(@PathVariable UUID accountId) {
        return accountMappingService.getMappingByAccountId(accountId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.noContent().build());
    }

    @PostMapping
    public ResponseEntity<AccountMappingResponse> saveMapping(@PathVariable UUID accountId,
                                                              @Valid @RequestBody AccountMappingRequest request) {
        return ResponseEntity.ok(accountMappingService.saveOrUpdateMapping(accountId, request));
    }
}
