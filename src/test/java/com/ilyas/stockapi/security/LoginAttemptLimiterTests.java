package com.ilyas.stockapi.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ilyas.stockapi.exception.TooManyRequestsException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

/** The failed-login counter on its own, with a clock the test moves forward. */
class LoginAttemptLimiterTests {

	private final MovableClock clock = new MovableClock();
	// 3 failures per username, 5 per address, counted for 15 minutes
	private final LoginAttemptLimiter limiter = new LoginAttemptLimiter(
			new SecurityProperties(null, Duration.ofHours(8), "admin", null, 3, 5, Duration.ofMinutes(15)), clock);

	@Test
	void aUsernameIsBlockedAfterTooManyFailuresUntilTheOldestLeavesTheWindow() {
		fail("sara", "10.0.0.1");
		clock.advance(Duration.ofMinutes(5));
		fail("sara", "10.0.0.2");
		fail("sara", "10.0.0.3");

		// From any address: changing address doesn't help a guesser
		assertThatThrownBy(() -> limiter.begin("sara", "10.0.0.4"))
				.isInstanceOf(TooManyRequestsException.class)
				.satisfies(e -> {
					TooManyRequestsException blocked = (TooManyRequestsException) e;
					assertThat(blocked.getCode()).isEqualTo("error.login.tooManyAttempts");
					assertThat(blocked.getArgs()).containsExactly(10L);
					assertThat(blocked.getRetryAfterSeconds()).isEqualTo(600L);
				});

		// 15 minutes after the first failure, one attempt is free again
		clock.advance(Duration.ofMinutes(10));
		limiter.begin("sara", "10.0.0.4");
	}

	@Test
	void aSuccessfulLoginClearsTheUsernamesFailures() {
		fail("sara", "10.0.0.1");
		fail("sara", "10.0.0.1");
		limiter.succeeded(limiter.begin("sara", "10.0.0.1"));

		fail("sara", "10.0.0.1");
		fail("sara", "10.0.0.1");
		limiter.begin("sara", "10.0.0.1");
	}

	@Test
	void anAddressIsBlockedAfterTooManyFailuresWhateverTheUsername() {
		for (int i = 0; i < 5; i++) {
			fail("user" + i, "10.0.0.9");
		}

		assertThatThrownBy(() -> limiter.begin("admin", "10.0.0.9")).isInstanceOf(TooManyRequestsException.class);
		// The same username from another address is not affected
		limiter.begin("admin", "10.0.0.10");
	}

	@Test
	void anAttemptInProgressCountsBeforeItsPasswordIsChecked() {
		// Three logins started at the same moment, none finished yet: a fourth one waits
		limiter.begin("sara", "10.0.0.1");
		limiter.begin("sara", "10.0.0.1");
		limiter.begin("sara", "10.0.0.1");

		assertThatThrownBy(() -> limiter.begin("sara", "10.0.0.1")).isInstanceOf(TooManyRequestsException.class);
	}

	@Test
	void retryAfterIsNeverZero() {
		fail("sara", "10.0.0.1");
		fail("sara", "10.0.0.1");
		fail("sara", "10.0.0.1");
		clock.advance(Duration.ofMinutes(15).minusMillis(1));

		assertThatThrownBy(() -> limiter.begin("sara", "10.0.0.1"))
				.satisfies(e -> {
					TooManyRequestsException blocked = (TooManyRequestsException) e;
					assertThat(blocked.getArgs()).containsExactly(1L);
					assertThat(blocked.getRetryAfterSeconds()).isEqualTo(1L);
				});
	}

	// A failed login: the attempt is counted and never marked as succeeded
	private void fail(String username, String address) {
		assertThat(limiter.begin(username, address)).isNotNull();
	}

	private static final class MovableClock extends Clock {

		private Instant now = Instant.parse("2026-10-19T10:00:00Z");

		void advance(Duration duration) {
			now = now.plus(duration);
		}

		@Override
		public Instant instant() {
			return now;
		}

		@Override
		public java.time.ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(java.time.ZoneId zone) {
			return this;
		}
	}
}
