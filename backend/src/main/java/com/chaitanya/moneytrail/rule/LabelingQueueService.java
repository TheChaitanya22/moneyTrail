package com.chaitanya.moneytrail.rule;

import java.util.List;

public interface LabelingQueueService {

    List<NeedsLabelingGroupResponse> getNeedsLabelingQueue();

    int resolveLabeling(ResolveLabelingRequest request);
}
