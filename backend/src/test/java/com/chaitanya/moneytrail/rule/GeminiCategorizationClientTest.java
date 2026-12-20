package com.chaitanya.moneytrail.rule;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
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

    @Test
    @DisplayName("API key uses x-goog-api-key header (never URL query param) and prompt uses opaque IDs")
    void shouldUseHeaderAuthAndOpaquePromptIds() {
        String url = GeminiCategorizationClient.buildApiUrl("gemini-2.5-flash");
        assertFalse(url.contains("?key="));

        HttpHeaders headers = GeminiCategorizationClient.buildHeaders("test-secret-key");
        assertEquals("test-secret-key", headers.getFirst("x-goog-api-key"));

        Map<String, String> mapping = new LinkedHashMap<>();
        String prompt = GeminiCategorizationClient.buildPrompt(
                List.of(new GeminiCategorizationClient.SanitizedBatchItem(
                        "rahul.verma@okicici", "Rahul Verma", "lunch", new BigDecimal("250.00"), "DEBIT"
                )),
                List.of("Food", "Other"),
                mapping
        );

        assertFalse(prompt.contains("rahul.verma@okicici"));
        assertTrue(prompt.contains("id=item_0"));
        assertEquals("rahul.verma@okicici", mapping.get("item_0"));
    }
}
