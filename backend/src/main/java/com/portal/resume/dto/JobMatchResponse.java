package com.portal.resume.dto;

import java.time.Instant;

public record JobMatchResponse(
        Long jobId,
        String title,
        String company,
        String description,
        String recruiterName,
        Instant createdAt,
        double matchScore,
        double similarity,
        String explanation
) {
}
