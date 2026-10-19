package com.ilyas.stockapi;

import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ilyas.stockapi.entity.AppUser;
import com.ilyas.stockapi.entity.Role;
import com.ilyas.stockapi.repository.AppUserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * Password guessing through POST /api/auth/login gets 429 after a few failures (3 per username and
 * 5 per address here). The counter lives as long as the application, so each test uses its own
 * usernames and addresses.
 */
@SpringBootTest(properties = {"app.security.login-max-failures=3", "app.security.login-max-failures-per-address=5"})
@AutoConfigureMockMvc
@Transactional
class LoginLimitTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private AppUserRepository userRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Test
	void afterTooManyFailuresEvenTheRightPasswordIsRefusedForAWhile() throws Exception {
		account("karim", "karim-password");

		for (int i = 0; i < 3; i++) {
			login("karim", "wrong-password", "10.1.0." + i).andExpect(status().isUnauthorized());
		}

		login("karim", "karim-password", "10.1.0.9")
				.andExpect(status().isTooManyRequests())
				.andExpect(header().string("Retry-After", matchesPattern("\\d+")))
				.andExpect(jsonPath("$.error", matchesPattern("Too many failed login attempts: try again in \\d+ minutes?")));
	}

	@Test
	void aSuccessfulLoginStartsTheCountAgain() throws Exception {
		account("nadia", "nadia-password");

		login("nadia", "wrong-password", "10.2.0.1").andExpect(status().isUnauthorized());
		login("nadia", "wrong-password", "10.2.0.1").andExpect(status().isUnauthorized());
		login("nadia", "nadia-password", "10.2.0.1").andExpect(status().isOk());
		login("nadia", "wrong-password", "10.2.0.1").andExpect(status().isUnauthorized());
		login("nadia", "wrong-password", "10.2.0.1").andExpect(status().isUnauthorized());
		login("nadia", "nadia-password", "10.2.0.1").andExpect(status().isOk());
	}

	@Test
	void oneAddressTryingManyUsernamesIsBlocked() throws Exception {
		account("omar", "omar-password");
		for (int i = 0; i < 5; i++) {
			login("nobody" + i, "some-password", "10.3.0.1").andExpect(status().isUnauthorized());
		}

		login("omar", "omar-password", "10.3.0.1").andExpect(status().isTooManyRequests());
		// Another address can still log in
		login("omar", "omar-password", "10.3.0.2").andExpect(status().isOk());
	}

	@Test
	void unknownUsernamesAreCountedLikeRealOnes() throws Exception {
		for (int i = 0; i < 3; i++) {
			login("ghost", "some-password", "10.4.0." + i).andExpect(status().isUnauthorized());
		}

		// The same 429 as for a real account: the answer doesn't reveal whether "ghost" exists
		login("ghost", "some-password", "10.4.0.9").andExpect(status().isTooManyRequests());
	}

	@Test
	void anOverlongUsernameIsRejectedBeforeBeingCounted() throws Exception {
		login("x".repeat(51), "some-password", "10.5.0.1")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.username").exists());
	}

	private void account(String username, String password) {
		AppUser user = new AppUser();
		user.setUsername(username);
		user.setPasswordHash(passwordEncoder.encode(password));
		user.setRole(Role.CASHIER);
		userRepository.save(user);
	}

	private ResultActions login(String username, String password, String address) throws Exception {
		return mockMvc.perform(post("/api/auth/login")
				.with(request -> {
					request.setRemoteAddr(address);
					return request;
				})
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}"));
	}
}
