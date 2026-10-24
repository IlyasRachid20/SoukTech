package com.ilyas.stockapi;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ilyas.stockapi.entity.AppUser;
import com.ilyas.stockapi.entity.Role;
import com.ilyas.stockapi.repository.AppUserRepository;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

/**
 * A token is only as good as its account: deleting or disabling the account, changing its role or
 * its password applies at once, not when the token expires 8 hours later. Uses real tokens.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class TokenRevocationTests {

	private static final String CASHIER = "{\"username\":\"sara\",\"password\":\"sara-password-1\",\"role\":\"CASHIER\"}";
	private static final String EXPIRED_MESSAGE = "Invalid or expired token: log in again with POST /api/auth/login";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private AppUserRepository userRepository;

	@Autowired
	private JwtEncoder jwtEncoder;

	private String adminToken;
	private long saraId;

	@BeforeEach
	void createCashier() throws Exception {
		adminToken = tokenFor("admin", "admin-test-password");
		String json = as(adminToken, post("/api/users"), CASHIER).andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		saraId = ((Number) JsonPath.read(json, "$.id")).longValue();
	}

	@Test
	void aDeletedUsersTokenStopsWorkingAtOnce() throws Exception {
		String sara = tokenFor("sara", "sara-password-1");
		mockMvc.perform(get("/api/products").header("Authorization", "Bearer " + sara)).andExpect(status().isOk());

		as(adminToken, delete("/api/users/" + saraId), null).andExpect(status().isNoContent());

		mockMvc.perform(get("/api/products").header("Authorization", "Bearer " + sara))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.error").value(EXPIRED_MESSAGE));
	}

	@Test
	void aDisabledUsersTokenStopsWorking() throws Exception {
		String sara = tokenFor("sara", "sara-password-1");
		AppUser user = userRepository.findByUsername("sara").orElseThrow();
		user.setEnabled(false);

		mockMvc.perform(get("/api/products").header("Authorization", "Bearer " + sara))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void theRoleComesFromTheAccountNotFromTheToken() throws Exception {
		as(adminToken, post("/api/users"), "{\"username\":\"boss\",\"password\":\"boss-password\",\"role\":\"ADMIN\"}")
				.andExpect(status().isCreated());
		String boss = tokenFor("boss", "boss-password");
		mockMvc.perform(get("/api/reports/summary").header("Authorization", "Bearer " + boss)).andExpect(status().isOk());

		userRepository.findByUsername("boss").orElseThrow().setRole(Role.CASHIER);

		mockMvc.perform(get("/api/reports/summary").header("Authorization", "Bearer " + boss))
				.andExpect(status().isForbidden());
		mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + boss))
				.andExpect(jsonPath("$.roles[0]").value("CASHIER"));
	}

	@Test
	void aUserChangesTheirPasswordAndOlderTokensStopWorking() throws Exception {
		String oldToken = tokenFor("sara", "sara-password-1");

		String json = as(oldToken, post("/api/auth/password"),
						"{\"currentPassword\":\"sara-password-1\",\"newPassword\":\"sara-password-2\"}")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.tokenType").value("Bearer"))
				.andReturn().getResponse().getContentAsString();
		String newToken = JsonPath.read(json, "$.accessToken");

		// The token returned keeps this session going; the one from before (another device, a thief) is dead
		mockMvc.perform(get("/api/products").header("Authorization", "Bearer " + newToken)).andExpect(status().isOk());
		mockMvc.perform(get("/api/products").header("Authorization", "Bearer " + oldToken))
				.andExpect(status().isUnauthorized());
		login("sara", "sara-password-1").andExpect(status().isUnauthorized());
		login("sara", "sara-password-2").andExpect(status().isOk());
	}

	@Test
	void changingThePasswordNeedsTheCurrentOne() throws Exception {
		String sara = tokenFor("sara", "sara-password-1");

		as(sara, post("/api/auth/password"), "{\"currentPassword\":\"not-my-password\",\"newPassword\":\"sara-password-2\"}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.currentPassword").value("The current password is incorrect"));
		as(sara, post("/api/auth/password"), "{\"currentPassword\":\"sara-password-1\",\"newPassword\":\"sara-password-1\"}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.newPassword").value("The new password must be different from the current one"));
		as(sara, post("/api/auth/password"), "{\"currentPassword\":\"sara-password-1\",\"newPassword\":\"short\"}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.newPassword").exists());

		// Nothing changed
		login("sara", "sara-password-1").andExpect(status().isOk());
	}

	@Test
	void changingThePasswordNeedsAToken() throws Exception {
		mockMvc.perform(post("/api/auth/password").contentType(MediaType.APPLICATION_JSON)
						.content("{\"currentPassword\":\"a-password\",\"newPassword\":\"b-password\"}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void anAdminResetsAForgottenPassword() throws Exception {
		String oldToken = tokenFor("sara", "sara-password-1");

		as(adminToken, put("/api/users/" + saraId + "/password"), "{\"password\":\"new-sara-password\"}")
				.andExpect(status().isNoContent());

		mockMvc.perform(get("/api/products").header("Authorization", "Bearer " + oldToken))
				.andExpect(status().isUnauthorized());
		login("sara", "sara-password-1").andExpect(status().isUnauthorized());
		login("sara", "new-sara-password").andExpect(status().isOk());
	}

	@Test
	void anAdminChangesTheirOwnPasswordWithTheirCurrentOne() throws Exception {
		long adminId = userRepository.findByUsername("admin").orElseThrow().getId();

		as(adminToken, put("/api/users/" + adminId + "/password"), "{\"password\":\"new-admin-password\"}")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("Use 'change my password' for your own account"));
	}

	@Test
	void aCashierCannotResetPasswords() throws Exception {
		String sara = tokenFor("sara", "sara-password-1");
		long adminId = userRepository.findByUsername("admin").orElseThrow().getId();

		as(sara, put("/api/users/" + adminId + "/password"), "{\"password\":\"taken-over-password\"}")
				.andExpect(status().isForbidden());
	}

	@Test
	void aResetPasswordFollowsThePasswordRules() throws Exception {
		as(adminToken, put("/api/users/" + saraId + "/password"), "{\"password\":\"short\"}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.password").exists());
		as(adminToken, put("/api/users/999999/password"), "{\"password\":\"long-enough-password\"}")
				.andExpect(status().isNotFound());
	}

	// Tokens issued before this check existed have no version: they keep working until they expire
	@Test
	void aTokenWithoutVersionStillWorksWhileThePasswordIsUnchanged() throws Exception {
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.subject("sara")
				.issuedAt(Instant.now())
				.expiresAt(Instant.now().plusSeconds(3600))
				.claim("roles", List.of("CASHIER"))
				.build();
		String unversioned = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
				.getTokenValue();

		mockMvc.perform(get("/api/products").header("Authorization", "Bearer " + unversioned)).andExpect(status().isOk());
	}

	private ResultActions as(String token, MockHttpServletRequestBuilder request, String body) throws Exception {
		request.header("Authorization", "Bearer " + token);
		if (body != null) {
			request.contentType(MediaType.APPLICATION_JSON).content(body);
		}
		return mockMvc.perform(request);
	}

	private ResultActions login(String username, String password) throws Exception {
		return mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}"));
	}

	private String tokenFor(String username, String password) throws Exception {
		String json = login(username, password).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		return JsonPath.read(json, "$.accessToken");
	}
}
