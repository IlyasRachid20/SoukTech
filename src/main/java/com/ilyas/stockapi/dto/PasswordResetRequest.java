package com.ilyas.stockapi.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body of PUT /api/users/{id}/password (ADMIN only): a new password for someone who forgot theirs. */
public record PasswordResetRequest(
        // BCrypt only uses the first 72 bytes of a password
        @NotBlank @Size(min = 8, max = 72) String password) {
}
