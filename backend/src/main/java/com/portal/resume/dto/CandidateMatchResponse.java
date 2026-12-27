package com.portal.resume.dto;

import java.time.Instant;

public record CandidateMatchResponse(
        Long candidateId,
        String candidateName,
        String candidateEmail,
        Long resumeId,
        String fileName,
        Instant uploadedAt,
        double matchScore,
        double similarity,
        String explanation
) {
}
