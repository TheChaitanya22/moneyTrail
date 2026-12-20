package com.chaitanya.moneytrail.rule;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.*;

/**
 * Privacy-first Gemini LLM helper.
 * Strictly strips account numbers, IFSC codes, VPAs, and dates before calling Gemini,
 * and sends the API key exclusively via the x-goog-api-key HTTP header.
 */
@Component
public class GeminiCategorizationClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiCategorizationClient.class);

    public record GeminiSuggestion(String categoryName, double confidence, String reasoning) {}

    public record SanitizedBatchItem(String id, String payee, String note, BigDecimal amount, String direction) {}

    @Value("${app.gemini.api-key:#{null}}")
    private String geminiApiKey;

    @Value("${app.gemini.model:gemini-2.5-flash}")
    private String geminiModel = "gemini-2.5-flash";

    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;

    public GeminiCategorizationClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(15000);
        this.restTemplate = new RestTemplate(factory);
    }

    /**
     * Strips sensitive banking tokens (long account/card/RRN digits, IFSC codes, VPAs, dates)
     * so no PII or banking identifier ever leaves the local machine.
     */
    public static String sanitizeText(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        String sanitized = input
                .replaceAll("[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+", "") // Remove UPI VPAs
                .replaceAll("\\b[A-Z]{4}0[A-Z0-9]{6}\\b", "")     // Remove IFSC codes
                .replaceAll("\\b\\d{6,}\\b", "")                   // Remove account/card/RRN numbers
                .replaceAll("\\b\\d{2}[,/\\-]\\d{2}[,/\\-]\\d{2,4}\\b", "") // Remove dates
                .replaceAll("[/|_]+", " ")
                .replaceAll("\\s+", " ")
                .trim();
        return sanitized.isEmpty() ? "Merchant" : sanitized;
    }

    public Optional<GeminiSuggestion> suggestCategory(String payee, String note, BigDecimal amount, String direction) {
        if (geminiApiKey == null || geminiApiKey.isBlank()) {
            return Optional.empty();
        }
        List<String> defaultCategories = List.of(
                "Food", "Groceries", "Travel", "Shopping", "Bills",
                "Rent", "Entertainment", "Health", "Transfers", "Cash", "Other"
        );
        Map<String, GeminiSuggestion> batchResult = suggestCategoriesBatch(
                List.of(new SanitizedBatchItem("single", payee, note, amount, direction)),
                defaultCategories
        );
        return Optional.ofNullable(batchResult.get("single"));
    }

    /**
     * Classifies up to 20 sanitized payees in a single Gemini API call using the user's live categories.
     */
    public Map<String, GeminiSuggestion> suggestCategoriesBatch(List<SanitizedBatchItem> items, List<String> availableCategories) {
        if (geminiApiKey == null || geminiApiKey.isBlank() || items == null || items.isEmpty()) {
            return Collections.emptyMap();
        }

        String model = (geminiModel == null || geminiModel.isBlank()) ? "gemini-2.5-flash" : geminiModel.trim();
        String url = buildApiUrl(model);

        Map<String, String> opaqueToOriginalId = new LinkedHashMap<>();
        String prompt = buildPrompt(items, availableCategories, opaqueToOriginalId);

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(Map.of("text", prompt)))
                )
        );

        HttpHeaders headers = buildHeaders(geminiApiKey.trim());

        try {
            String response = restTemplate.postForObject(url, new HttpEntity<>(requestBody, headers), String.class);
            if (response == null) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Gemini returned an empty response.");
            }

            JsonNode root = objectMapper.readTree(response);
            JsonNode candidates = root.path("candidates");
            if (!candidates.isArray() || candidates.isEmpty()) {
                return Collections.emptyMap();
            }

            String rawText = candidates.get(0).path("content").path("parts").get(0).path("text").asText("");
            String cleanJson = rawText.replace("```json", "").replace("```", "").trim();
            JsonNode arrayNode = objectMapper.readTree(cleanJson);

            Map<String, GeminiSuggestion> results = new HashMap<>();
            if (arrayNode.isArray()) {
                for (JsonNode node : arrayNode) {
                    String returnedId = node.path("id").asText("");
                    String originalId = opaqueToOriginalId.getOrDefault(returnedId, "");
                    if (originalId.isBlank()) {
                        continue;
                    }
                    String category = node.path("category").asText("Other");
                    double confidence = node.path("confidence").asDouble(0.8);
                    String reasoning = node.path("reasoning").asText("");
                    results.put(originalId, new GeminiSuggestion(category, confidence, reasoning));
                }
            }
            return results;
        } catch (HttpStatusCodeException ex) {
            int code = ex.getStatusCode().value();
            log.warn("Gemini API returned HTTP {}", code);
            if (code == 401 || code == 403) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Gemini rejected the API key. Check GEMINI_API_KEY in application.properties or environment.");
            }
            if (code == 429) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Gemini rate limit reached. Try again in a minute.");
            }
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Gemini request failed (HTTP " + code + ").");
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Failed to call or parse Gemini response: {}", ex.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not parse AI suggestions from Gemini.");
        }
    }

    static String buildApiUrl(String model) {
        return "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
    }

    static HttpHeaders buildHeaders(String apiKey) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("x-goog-api-key", apiKey);
        return headers;
    }

    static String buildPrompt(List<SanitizedBatchItem> items,
                              List<String> availableCategories,
                              Map<String, String> opaqueToOriginalId) {
        String categoriesList = String.join(", ", availableCategories);
        StringBuilder promptBuilder = new StringBuilder();
        promptBuilder.append("""
                You are a personal finance assistant for Indian UPI and bank transactions.
                For each item below, pick the single best category from this exact list:
                [%s]

                Respond strictly as a raw JSON array without markdown:
                [{"id": "...", "category": "...", "confidence": 0.9, "reasoning": "Brief 3-6 word reason"}]

                Items:
                """.formatted(categoriesList));

        // Use opaque index IDs so raw VPAs or narrations passed as item.id() never leave the machine.
        int idx = 0;
        for (SanitizedBatchItem item : items) {
            String opaqueId = "item_" + idx++;
            opaqueToOriginalId.put(opaqueId, item.id());
            promptBuilder.append(String.format("- id=%s | Payee=%s | Note=%s | Amount=INR %s | Dir=%s%n",
                    opaqueId,
                    sanitizeText(item.payee()),
                    sanitizeText(item.note()),
                    item.amount() != null ? item.amount().toPlainString() : "0",
                    item.direction() != null ? item.direction() : "DEBIT"
            ));
        }
        return promptBuilder.toString();
    }
}
