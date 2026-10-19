package com.ilyas.stockapi.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

/**
 * Settings under "app.security" in application.properties.
 *
 * @param jwtSecret                  key used to sign tokens (APP_JWT_SECRET), at least 32 bytes; random if empty
 * @param tokenValidity              how long a token stays valid after login
 * @param adminUsername              first account, created when there are no users yet
 * @param adminPassword              its password (APP_ADMIN_PASSWORD); generated and logged once if empty
 * @param loginMaxFailures           failed logins allowed for one username within loginWindow
 * @param loginMaxFailuresPerAddress failed logins allowed from one address (IP) within loginWindow
 * @param loginWindow                how long a failed login counts; once a limit is reached, logging
 *                                   in is refused until the oldest failure is that old
 */
@ConfigurationProperties("app.security")
public record SecurityProperties(
        String jwtSecret,
        @DefaultValue("8h") Duration tokenValidity,
        @DefaultValue("admin") String adminUsername,
        String adminPassword,
        @DefaultValue("5") int loginMaxFailures,
        @DefaultValue("20") int loginMaxFailuresPerAddress,
        @DefaultValue("15m") Duration loginWindow) {
}
