package com.chaitanya.moneytrail.rule;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/labeling-queue")
public class LabelingQueueController {

    private final LabelingQueueService labelingQueueService;

    public LabelingQueueController(LabelingQueueService labelingQueueService) {
        this.labelingQueueService = labelingQueueService;
    }

    @GetMapping
    public ResponseEntity<List<NeedsLabelingGroupResponse>> getNeedsLabelingQueue() {
        return ResponseEntity.ok(labelingQueueService.getNeedsLabelingQueue());
    }

    @PostMapping("/ai-suggest")
    public ResponseEntity<Map<String, GeminiCategorizationClient.GeminiSuggestion>> suggestWithAi() {
        return ResponseEntity.ok(labelingQueueService.suggestWithAi());
    }

    @PostMapping("/resolve")
    public ResponseEntity<Map<String, Object>> resolveLabeling(@Valid @RequestBody ResolveLabelingRequest request) {
        int updated = labelingQueueService.resolveLabeling(request);
        return ResponseEntity.ok(Map.of(
                "updatedCount", updated,
                "message", "Successfully labeled payee and updated " + updated + " transactions."
        ));
    }
}
