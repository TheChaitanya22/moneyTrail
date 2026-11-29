package com.chaitanya.moneytrail.rule;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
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

    @Test
    @DisplayName("Sanitizer strips VPAs, IFSC codes, account numbers, and dates before AI calls")
    void shouldSanitizeSensitiveTokens() {
        String raw = "NEFT/085501003037/HDFC0001234/Swiggy/XX1234@okicici/02,11,2026/Dinner";
        String sanitized = GeminiCategorizationClient.sanitizeText(raw);

        assertFalse(sanitized.contains("085501003037"));
        assertFalse(sanitized.contains("HDFC0001234"));
        assertFalse(sanitized.contains("okicici"));
        assertFalse(sanitized.contains("02,11,2026"));
        assertTrue(sanitized.contains("Swiggy"));
        assertTrue(sanitized.contains("Dinner"));
    }
}
