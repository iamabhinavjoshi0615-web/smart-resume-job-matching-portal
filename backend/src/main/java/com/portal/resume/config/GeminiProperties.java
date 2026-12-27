package com.portal.resume.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.gemini")
public record GeminiProperties(
        String apiKey,
        String baseUrl,
        String embeddingModel,
        String chatModel,
        Integer embeddingDimensions,
        int topExplanations,
        int maxInputChars
) {
}
