package com.chaitanya.moneytrail.rule;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/rules")
public class CategorizationRuleController {

    private final RuleEngineService ruleEngineService;

    public CategorizationRuleController(RuleEngineService ruleEngineService) {
        this.ruleEngineService = ruleEngineService;
    }

    @GetMapping
    public ResponseEntity<List<CategorizationRuleResponse>> getAllRules() {
        return ResponseEntity.ok(ruleEngineService.getAllRules());
    }

    @PostMapping
    public ResponseEntity<CategorizationRuleResponse> createRule(@Valid @RequestBody CategorizationRuleRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ruleEngineService.createRule(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CategorizationRuleResponse> updateRule(@PathVariable UUID id,
                                                                 @Valid @RequestBody CategorizationRuleRequest request) {
        return ResponseEntity.ok(ruleEngineService.updateRule(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteRule(@PathVariable UUID id) {
        ruleEngineService.deleteRule(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/preview")
    public ResponseEntity<RulePreviewResponse> previewRule(@RequestBody CategorizationRuleRequest request) {
        return ResponseEntity.ok(ruleEngineService.previewRule(request));
    }

    @PostMapping("/{id}/apply")
    public ResponseEntity<Map<String, Object>> applySingleRule(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "false") boolean includeCategorized) {
        int updated = ruleEngineService.applyRuleRetroactively(id, includeCategorized);
        return ResponseEntity.ok(Map.of("updatedCount", updated, "message", "Applied rule to " + updated + " transactions."));
    }

    @PostMapping("/apply-retroactive")
    public ResponseEntity<Map<String, Object>> applyRulesRetroactive(
            @RequestParam(defaultValue = "false") boolean includeCategorized) {
        int updated = ruleEngineService.applyAllRulesRetroactively(includeCategorized);
        return ResponseEntity.ok(Map.of("updatedCount", updated, "message", "Successfully categorized " + updated + " past transactions."));
    }
}
