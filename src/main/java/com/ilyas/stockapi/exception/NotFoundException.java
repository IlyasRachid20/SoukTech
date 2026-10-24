package com.ilyas.stockapi.exception;

/** The requested resource doesn't exist. Returned as HTTP 404 by ApiErrorHandler. */
public class NotFoundException extends ApiException {

    public NotFoundException() {
        super("error.notFound");
    }

    public NotFoundException(String code, Object... args) {
        super(code, args);
    }
}
