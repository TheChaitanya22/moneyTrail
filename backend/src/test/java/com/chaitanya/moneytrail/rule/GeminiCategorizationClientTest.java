package com.chaitanya.moneytrail.rule;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class GeminiCategorizationClientTest {

    @Test
    @DisplayName("When API key is not configured, client gracefully returns empty Optional")
    void shouldReturnEmptyWhenNoApiKey() {
        GeminiCategorizationClient client = new GeminiCategorizationClient(new ObjectMapper());
        // By default geminiApiKey is null

        Optional<GeminiCategorizationClient.GeminiSuggestion> result = client.suggestCategory(
                "SWIGGY",
                "Dinner with friends",
                new BigDecimal("450.00"),
                "DEBIT"
        );

        assertTrue(result.isEmpty());
    }
}
