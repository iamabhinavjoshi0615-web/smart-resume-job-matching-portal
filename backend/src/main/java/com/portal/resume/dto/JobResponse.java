package com.portal.resume.dto;

import java.time.Instant;

public record JobResponse(
        Long id,
        String title,
        String company,
        String description,
        String recruiterName,
        String recruiterEmail,
        Instant createdAt
) {
}
