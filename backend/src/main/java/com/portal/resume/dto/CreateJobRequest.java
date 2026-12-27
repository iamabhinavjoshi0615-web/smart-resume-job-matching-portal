package com.portal.resume.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateJobRequest(
        @NotBlank(message = "Job title is required")
        @Size(max = 200, message = "Job title must be at most 200 characters")
        String title,

        @NotBlank(message = "Company name is required")
        @Size(max = 200, message = "Company name must be at most 200 characters")
        String company,

        @NotBlank(message = "Job description is required")
        @Size(max = 20000, message = "Job description must be at most 20000 characters")
        String description
) {
}
