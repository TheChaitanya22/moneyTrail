package com.chaitanya.moneytrail.rule;

import java.util.List;
import java.util.Map;

public interface LabelingQueueService {

    List<NeedsLabelingGroupResponse> getNeedsLabelingQueue();

    Map<String, GeminiCategorizationClient.GeminiSuggestion> suggestWithAi();

    int resolveLabeling(ResolveLabelingRequest request);
}
