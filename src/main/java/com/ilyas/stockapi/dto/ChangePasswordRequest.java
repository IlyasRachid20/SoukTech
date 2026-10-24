package com.ilyas.stockapi.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body of POST /api/auth/password: the logged-in user changes their own password. */
public record ChangePasswordRequest(
        @NotBlank String currentPassword,
        // BCrypt only uses the first 72 bytes of a password
        @NotBlank @Size(min = 8, max = 72) String newPassword) {
}
