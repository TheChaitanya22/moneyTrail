package com.chaitanya.moneytrail.rule;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.Collections;
import java.util.List;

public final class RuleConditionCodec {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final TypeReference<List<RuleCondition>> LIST_TYPE = new TypeReference<>() {};

    private RuleConditionCodec() {}

    public static List<RuleCondition> decode(String json) {
        if (json == null || json.isBlank()) {
            return Collections.emptyList();
        }
        try {
            List<RuleCondition> parsed = MAPPER.readValue(json, LIST_TYPE);
            return parsed != null ? parsed : Collections.emptyList();
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    public static String encode(List<RuleCondition> conditions) {
        if (conditions == null || conditions.isEmpty()) {
            return null;
        }
        try {
            return MAPPER.writeValueAsString(conditions);
        } catch (Exception e) {
            return null;
        }
    }
}
