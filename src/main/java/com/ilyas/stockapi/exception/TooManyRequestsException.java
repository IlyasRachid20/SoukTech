package com.ilyas.stockapi.exception;

/**
 * The client sent too many requests of a kind in a short time. Returned as HTTP 429 by ApiErrorHandler,
 * with a Retry-After header when the wait is known.
 */
public class TooManyRequestsException extends RuntimeException {

    private final Long retryAfterSeconds;

    public TooManyRequestsException(String message) {
        this(message, null);
    }

    public TooManyRequestsException(String message, Long retryAfterSeconds) {
        super(message);
        this.retryAfterSeconds = retryAfterSeconds;
    }

    /** Seconds to wait before trying again, or null when unknown. */
    public Long getRetryAfterSeconds() {
        return retryAfterSeconds;
    }
}
