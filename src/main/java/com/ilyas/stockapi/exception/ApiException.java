package com.ilyas.stockapi.exception;

import java.util.Arrays;

/**
 * An error the client can do something about. It carries a key of messages*.properties and the
 * values that go into the sentence; ApiErrorHandler writes it in the language of the request.
 * Ids are passed as text, so they are never shown with thousands separators.
 */
public abstract class ApiException extends RuntimeException {

    private final String code;
    private final transient Object[] args;

    protected ApiException(String code, Object... args) {
        // The key and the values: what the logs show
        super(code + (args.length > 0 ? " " + Arrays.toString(args) : ""));
        this.code = code;
        this.args = args;
    }

    public String getCode() {
        return code;
    }

    public Object[] getArgs() {
        return args.clone();
    }
}
