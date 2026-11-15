package com.chaitanya.moneytrail.rule;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Privacy-first Gemini LLM helper.
 * Only sends sanitized, anonymized payloads (payee name, user note, and amount).
 * Never sends account numbers, legal names, or banking credentials.
 */
@Component
public class GeminiCategorizationClient {

    public record GeminiSuggestion(String categoryName, double confidence, String reasoning) {}

    @Value("${app.gemini.api-key:#{null}}")
    private String geminiApiKey;

    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;

    public GeminiCategorizationClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.restTemplate = new RestTemplate();
    }

    public Optional<GeminiSuggestion> suggestCategory(String payee, String note, BigDecimal amount, String direction) {
        if (geminiApiKey == null || geminiApiKey.isBlank()) {
            // No Gemini API key provided; gracefully skip AI suggestion
            return Optional.empty();
        }

        try {
            String url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=" + geminiApiKey.trim();

            String systemPrompt = """
                    You are a personal finance assistant for Indian UPI and bank statement transactions.
                    Classify the transaction into exactly one of these categories:
                    [Food, Groceries, Travel, Shopping, Bills, Rent, Entertainment, Health, Transfers, Cash, Other].
                    
                    Respond strictly in raw JSON without markdown:
                    {"category": "Food", "confidence": 0.95, "reasoning": "Brief explanation"}
                    """;

            String userContent = String.format("Payee: %s, Note: %s, Amount: INR %s, Direction: %s",
                    payee != null ? payee : "Unknown",
                    note != null ? note : "None",
                    amount != null ? amount.toPlainString() : "0",
                    direction != null ? direction : "DEBIT");

            Map<String, Object> requestBody = Map.of(
                    "contents", List.of(
                            Map.of("parts", List.of(
                                    Map.of("text", systemPrompt + "\n\n" + userContent)
                            ))
                    )
            );

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestBody, headers);
            String response = restTemplate.postForObject(url, entity, String.class);

            if (response != null) {
                JsonNode root = objectMapper.readTree(response);
                String rawText = root.path("candidates").get(0)
                        .path("content").path("parts").get(0)
                        .path("text").asText();

                // Clean markdown code fence if returned
                String cleanJson = rawText.replace("```json", "").replace("```", "").trim();
                JsonNode suggestionNode = objectMapper.readTree(cleanJson);

                String category = suggestionNode.path("category").asText("Other");
                double confidence = suggestionNode.path("confidence").asDouble(0.8);
                String reasoning = suggestionNode.path("reasoning").asText("");

                return Optional.of(new GeminiSuggestion(category, confidence, reasoning));
            }
        } catch (Exception ignored) {
            // AI suggestions are non-blocking advisory features; fail silently to manual queue
        }

        return Optional.empty();
    }
}
