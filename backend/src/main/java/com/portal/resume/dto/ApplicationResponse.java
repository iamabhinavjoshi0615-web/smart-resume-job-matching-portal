package com.portal.resume.dto;

import com.portal.resume.entity.ApplicationStatus;

import java.time.Instant;

public record ApplicationResponse(
        Long id,
        Long jobId,
        String jobTitle,
        String company,
        Long candidateId,
        String candidateName,
        String candidateEmail,
        Long resumeId,
        String resumeFileName,
        ApplicationStatus status,
        Instant appliedAt
) {
}
