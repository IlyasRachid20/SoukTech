package com.ilyas.stockapi.security;

import com.ilyas.stockapi.exception.TooManyRequestsException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Slows down password guessing on the login and on the password change.
 *
 * Every attempt is counted before the password is checked, so a burst of parallel requests can't
 * slip through between the check and the count; a successful attempt is removed again and clears
 * the username's failures. Once a username, or an address, has too many attempts in the window,
 * further attempts get 429 until the oldest one leaves the window, even with the right password.
 *
 * The username limit stops a guesser who changes addresses (or fakes them through X-Forwarded-For);
 * the address limit stops one machine from trying many usernames. The price: someone who knows a
 * username can stop it from logging in for the length of the window (tokens already issued keep
 * working). Kept in memory: enough for one server; with several, this moves to a shared store
 * such as Redis.
 */
@Component
public class LoginAttemptLimiter {

    // Bounds the memory a flood of made-up usernames or addresses can take
    private static final int MAX_TRACKED_KEYS = 50_000;

    private final int maxPerUser;
    private final int maxPerAddress;
    private final Duration window;
    private final Clock clock;
    private final Map<String, Deque<Instant>> byUser = new ConcurrentHashMap<>();
    private final Map<String, Deque<Instant>> byAddress = new ConcurrentHashMap<>();

    @Autowired
    public LoginAttemptLimiter(SecurityProperties properties) {
        this(properties, Clock.systemUTC());
    }

    LoginAttemptLimiter(SecurityProperties properties, Clock clock) {
        this.maxPerUser = properties.loginMaxFailures();
        this.maxPerAddress = properties.loginMaxFailuresPerAddress();
        this.window = properties.loginWindow();
        this.clock = clock;
    }

    /** One attempt in progress, to pass to {@link #succeeded} when the password was right. */
    public record Attempt(String username, String address, Instant at) {
    }

    /** Counts an attempt, or throws TooManyRequestsException when the username or the address is blocked. */
    public Attempt begin(String username, String address) {
        Instant now = clock.instant();
        forgetOldKeys(now);
        Deque<Instant> userAttempts = byUser.computeIfAbsent(username, key -> new ArrayDeque<>());
        Deque<Instant> addressAttempts = byAddress.computeIfAbsent(address, key -> new ArrayDeque<>());
        // Always the username first, then the address: one order for every thread, so no deadlock
        synchronized (userAttempts) {
            synchronized (addressAttempts) {
                expire(userAttempts, now);
                expire(addressAttempts, now);
                if (userAttempts.size() >= maxPerUser) {
                    throw blocked(userAttempts, now);
                }
                if (addressAttempts.size() >= maxPerAddress) {
                    throw blocked(addressAttempts, now);
                }
                userAttempts.addLast(now);
                addressAttempts.addLast(now);
            }
        }
        return new Attempt(username, address, now);
    }

    /** The password was right: the attempt no longer counts, and the username starts again from zero. */
    public void succeeded(Attempt attempt) {
        Deque<Instant> userAttempts = byUser.get(attempt.username());
        if (userAttempts != null) {
            synchronized (userAttempts) {
                userAttempts.clear();
            }
        }
        Deque<Instant> addressAttempts = byAddress.get(attempt.address());
        if (addressAttempts != null) {
            synchronized (addressAttempts) {
                addressAttempts.removeLastOccurrence(attempt.at());
            }
        }
    }

    private void expire(Deque<Instant> attempts, Instant now) {
        while (!attempts.isEmpty() && !attempts.peekFirst().isAfter(now.minus(window))) {
            attempts.pollFirst();
        }
    }

    private TooManyRequestsException blocked(Deque<Instant> attempts, Instant now) {
        long seconds = Math.max(1, Duration.between(now, attempts.peekFirst().plus(window)).toSeconds());
        long minutes = (seconds + 59) / 60;
        return new TooManyRequestsException("Too many failed login attempts: try again in "
                + minutes + (minutes == 1 ? " minute" : " minutes"), seconds);
    }

    // Drops keys with no attempt left in the window once there are many of them. If a flood of
    // made-up keys within one window still leaves too many, everything is forgotten rather than
    // letting memory grow without end.
    private void forgetOldKeys(Instant now) {
        for (Map<String, Deque<Instant>> attempts : List.of(byUser, byAddress)) {
            if (attempts.size() > MAX_TRACKED_KEYS) {
                attempts.values().removeIf(times -> {
                    synchronized (times) {
                        expire(times, now);
                        return times.isEmpty();
                    }
                });
                if (attempts.size() > MAX_TRACKED_KEYS) {
                    attempts.clear();
                }
            }
        }
    }
}
