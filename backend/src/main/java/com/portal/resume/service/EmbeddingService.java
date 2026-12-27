package com.portal.resume.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.portal.resume.config.ApiException;
import com.portal.resume.config.GeminiProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class EmbeddingService {

    private static final Logger log = LoggerFactory.getLogger(EmbeddingService.class);
    private static final String API_KEY_HEADER = "x-goog-api-key";

    private final RestClient geminiRestClient;
    private final GeminiProperties properties;
    private final ObjectMapper objectMapper;

    public EmbeddingService(
            RestClient geminiRestClient,
            GeminiProperties properties,
            ObjectMapper objectMapper
    ) {
        this.geminiRestClient = geminiRestClient;
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    public double[] generateEmbedding(String text) {
        requireApiKey();
        if (text == null || text.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot generate an embedding for empty text.");
        }

        String truncated = truncate(text, properties.maxInputChars());
        String model = properties.embeddingModel();

        Map<String, Object> requestBody = new LinkedHashMap<>();
        requestBody.put("model", "models/" + model);
        requestBody.put("content", Map.of("parts", List.of(Map.of("text", truncated))));
        requestBody.put("taskType", "SEMANTIC_SIMILARITY");
        if (properties.embeddingDimensions() != null && properties.embeddingDimensions() > 0) {
            requestBody.put("outputDimensionality", properties.embeddingDimensions());
        }

        try {
            String responseBody = geminiRestClient.post()
                    .uri("/v1beta/models/{model}:embedContent", model)
                    .header(API_KEY_HEADER, properties.apiKey())
                    .body(requestBody)
                    .retrieve()
                    .body(String.class);

            return parseEmbeddingValues(responseBody);
        } catch (RestClientResponseException ex) {
            log.error("Gemini embedding API returned status {}: {}", ex.getStatusCode(), ex.getResponseBodyAsString());
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Failed to generate embedding from Gemini API (HTTP " + ex.getStatusCode().value() + ").",
                    ex
            );
        } catch (RestClientException ex) {
            log.error("Error calling Gemini embedding API", ex);
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to reach Gemini embedding API. Please try again later.",
                    ex
            );
        }
    }

    public String generateEmbeddingJson(String text) {
        return toJson(generateEmbedding(text));
    }

    public String toJson(double[] vector) {
        try {
            return objectMapper.writeValueAsString(vector);
        } catch (JsonProcessingException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to serialize embedding vector.", ex);
        }
    }

    public double[] fromJson(String embeddingJson) {
        if (embeddingJson == null || embeddingJson.isBlank()) {
            return new double[0];
        }
        try {
            return objectMapper.readValue(embeddingJson, double[].class);
        } catch (JsonProcessingException ex) {
            log.warn("Failed to deserialize stored embedding JSON", ex);
            return new double[0];
        }
    }

    private double[] parseEmbeddingValues(String responseBody) {
        if (responseBody == null || responseBody.isBlank()) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Gemini embedding API returned an empty response.");
        }

        try {
            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode values = root.path("embedding").path("values");
            if (!values.isArray() || values.isEmpty()) {
                throw new ApiException(
                        HttpStatus.BAD_GATEWAY,
                        "Gemini embedding API response did not contain embedding values."
                );
            }

            double[] vector = new double[values.size()];
            for (int i = 0; i < values.size(); i++) {
                vector[i] = values.get(i).asDouble();
            }
            return vector;
        } catch (JsonProcessingException ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Failed to parse Gemini embedding API response.", ex);
        }
    }

    private void requireApiKey() {
        if (properties.apiKey() == null || properties.apiKey().isBlank()) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "GEMINI_API_KEY is not configured. Please set the GEMINI_API_KEY environment variable."
            );
        }
    }

    private String truncate(String text, int maxChars) {
        String trimmed = text.trim();
        if (maxChars <= 0 || trimmed.length() <= maxChars) {
            return trimmed;
        }
        return trimmed.substring(0, maxChars);
    }
}
