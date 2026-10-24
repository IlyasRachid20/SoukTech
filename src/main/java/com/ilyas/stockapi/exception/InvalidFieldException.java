package com.ilyas.stockapi.exception;

/**
 * One field of the request is wrong for a reason only the server knows, e.g. the current password.
 * Returned as HTTP 400 with the same shape as the validation errors: {"errors": {"field": "message"}},
 * so the interface shows it under that field.
 */
public class InvalidFieldException extends ApiException {

    private final String field;

    public InvalidFieldException(String field, String code, Object... args) {
        super(code, args);
        this.field = field;
    }

    public String getField() {
        return field;
    }
}
