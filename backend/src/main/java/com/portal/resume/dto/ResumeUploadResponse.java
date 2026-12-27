package com.portal.resume.dto;

import java.time.Instant;

public record ResumeUploadResponse(
        Long id,
        String fileName,
        int extractedCharCount,
        String previewText,
        Instant uploadedAt
) {
}
