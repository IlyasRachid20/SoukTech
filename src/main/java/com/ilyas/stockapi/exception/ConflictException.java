package com.ilyas.stockapi.exception;

/** The request breaks a business rule, e.g. not enough stock or an email already used. Returned as HTTP 409 by ApiErrorHandler. */
public class ConflictException extends ApiException {

    public ConflictException(String code, Object... args) {
        super(code, args);
    }
}
