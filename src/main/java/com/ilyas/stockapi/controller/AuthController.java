package com.ilyas.stockapi.controller;

import com.ilyas.stockapi.dto.ChangePasswordRequest;
import com.ilyas.stockapi.dto.LoginRequest;
import com.ilyas.stockapi.dto.LoginResponse;
import com.ilyas.stockapi.security.LoginAttemptLimiter;
import com.ilyas.stockapi.security.TokenService;
import com.ilyas.stockapi.service.UserService;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final TokenService tokenService;
    private final LoginAttemptLimiter loginLimiter;
    private final UserService userService;

    public AuthController(AuthenticationManager authenticationManager, TokenService tokenService,
            LoginAttemptLimiter loginLimiter, UserService userService) {
        this.authenticationManager = authenticationManager;
        this.tokenService = tokenService;
        this.loginLimiter = loginLimiter;
        this.userService = userService;
    }

    // A wrong username, a wrong password and a disabled account all return the same 401,
    // so the response doesn't reveal which usernames exist. Too many failures: 429 (LoginAttemptLimiter).
    // @SecurityRequirements() with nothing inside: Swagger UI never sends the token here
    @SecurityRequirements()
    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        LoginAttemptLimiter.Attempt attempt = loginLimiter.begin(request.username(), http.getRemoteAddr());
        // A wrong password throws here, and the attempt keeps counting
        Authentication authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(request.username(), request.password()));
        loginLimiter.succeeded(attempt);
        return tokenService.issue(authentication.getName());
    }

    // Who the current token belongs to
    @GetMapping("/me")
    public Map<String, Object> me(Authentication authentication) {
        return Map.of("username", authentication.getName(), "roles", TokenService.rolesOf(authentication));
    }

    // Changes the logged-in user's password. Every token issued before stops working (another
    // device, a stolen token); the response is a new token for this session. Wrong current
    // passwords count like failed logins, so a stolen token can't be used to guess the password.
    @PostMapping("/password")
    public LoginResponse changePassword(@Valid @RequestBody ChangePasswordRequest request,
            Authentication authentication, HttpServletRequest http) {
        userService.refuseSharedDemoAccount(authentication.getName());
        LoginAttemptLimiter.Attempt attempt = loginLimiter.begin(authentication.getName(), http.getRemoteAddr());
        userService.changeOwnPassword(authentication.getName(), request);
        loginLimiter.succeeded(attempt);
        return tokenService.issue(authentication.getName());
    }
}
