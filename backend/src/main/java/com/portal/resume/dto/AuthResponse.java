package com.portal.resume.dto;

import com.portal.resume.entity.Role;

public record AuthResponse(
        String token,
        Role role,
        String name,
        String email
) {
}
