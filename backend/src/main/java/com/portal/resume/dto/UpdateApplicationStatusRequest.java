package com.portal.resume.dto;

import com.portal.resume.entity.ApplicationStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateApplicationStatusRequest(
        @NotNull(message = "Status is required (SHORTLISTED or REJECTED)")
        ApplicationStatus status
) {
}
