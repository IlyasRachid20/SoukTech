package com.ilyas.stockapi.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.Locale;

/** Body of POST /api/auth/login. */
// Usernames are 50 characters at most: a longer one can't exist, and the failed-login counter
// (LoginAttemptLimiter) keeps every username it sees for a while
public record LoginRequest(@NotBlank @Size(max = 50) String username, @NotBlank String password) {

    public LoginRequest {
        username = (username == null) ? null : username.trim().toLowerCase(Locale.ROOT);
    }
}
