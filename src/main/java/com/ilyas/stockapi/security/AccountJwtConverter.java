package com.ilyas.stockapi.security;

import com.ilyas.stockapi.entity.AppUser;
import com.ilyas.stockapi.repository.AppUserRepository;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Turns a token whose signature and expiry are valid into the logged-in user, checked against the
 * database on every request. So a token stops working as soon as its account is deleted or
 * disabled, or its password changes (the token's version no longer matches the account's), and
 * the role comes from the account, not from the token: a role change applies at once.
 * The cost is one indexed query per request.
 */
@Component
public class AccountJwtConverter implements Converter<Jwt, AbstractAuthenticationToken> {

    private final AppUserRepository userRepository;

    public AccountJwtConverter(AppUserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        String username = jwt.getSubject();
        AppUser user = (username == null ? null : userRepository.findByUsername(username).orElse(null));
        if (user == null || !user.isEnabled()) {
            throw new InvalidBearerTokenException("The account of this token no longer exists or is disabled");
        }
        if (versionOf(jwt) != user.getTokenVersion()) {
            throw new InvalidBearerTokenException("This token was issued before the last password change");
        }
        return new JwtAuthenticationToken(jwt, List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name())),
                user.getUsername());
    }

    // Tokens issued before versions existed have none: they count as version 0, the starting value
    private static int versionOf(Jwt jwt) {
        return jwt.getClaims().get(TokenService.VERSION_CLAIM) instanceof Number version ? version.intValue() : 0;
    }
}
