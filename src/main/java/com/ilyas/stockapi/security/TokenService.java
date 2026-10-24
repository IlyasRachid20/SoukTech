package com.ilyas.stockapi.security;

import com.ilyas.stockapi.dto.LoginResponse;
import com.ilyas.stockapi.entity.AppUser;
import com.ilyas.stockapi.repository.AppUserRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

/** Creates the signed JWT returned by POST /api/auth/login and by a password change. */
@Service
public class TokenService {

    /** Claim holding the account's token version: see {@link AccountJwtConverter}. */
    public static final String VERSION_CLAIM = "ver";

    private final JwtEncoder jwtEncoder;
    private final SecurityProperties properties;
    private final AppUserRepository userRepository;

    public TokenService(JwtEncoder jwtEncoder, SecurityProperties properties, AppUserRepository userRepository) {
        this.jwtEncoder = jwtEncoder;
        this.properties = properties;
        this.userRepository = userRepository;
    }

    public LoginResponse issue(String username) {
        AppUser user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalStateException("No account " + username + " to issue a token for"));
        Instant now = Instant.now();
        Instant expiresAt = now.plus(properties.tokenValidity());

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("stock-api")
                .subject(user.getUsername())
                .issuedAt(now)
                .expiresAt(expiresAt)
                // For clients that read the token; the server takes the role from the account
                .claim("roles", List.of(user.getRole().name()))
                .claim(VERSION_CLAIM, user.getTokenVersion())
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();

        return new LoginResponse(token, "Bearer", properties.tokenValidity().toSeconds());
    }

    // "ROLE_ADMIN" -> "ADMIN". Other authorities are skipped, e.g. FACTOR_PASSWORD, which Spring
    // Security 7 adds after a password login to record how the user authenticated: it is not a role.
    public static List<String> rolesOf(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(authority -> authority.startsWith("ROLE_"))
                .map(authority -> authority.substring("ROLE_".length()))
                .toList();
    }
}
