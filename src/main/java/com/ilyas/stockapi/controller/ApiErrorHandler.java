package com.ilyas.stockapi.controller;

import com.ilyas.stockapi.exception.ApiException;
import com.ilyas.stockapi.exception.BadRequestException;
import com.ilyas.stockapi.exception.ConflictException;
import com.ilyas.stockapi.exception.InvalidFieldException;
import com.ilyas.stockapi.exception.NotFoundException;
import com.ilyas.stockapi.exception.TooManyRequestsException;
import com.ilyas.stockapi.i18n.Texts;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.TypeMismatchException;
import org.springframework.context.NoSuchMessageException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.InvalidDataAccessApiUsageException;
import org.springframework.data.core.PropertyReferenceException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import java.util.Map;
import java.util.TreeMap;

/**
 * Gives every error the same JSON shape:
 * {"error": "message"} for most errors, and {"errors": {"field": "message"}} for invalid request bodies.
 * Extending ResponseEntityExceptionHandler also covers the errors Spring MVC raises itself
 * (malformed JSON, wrong HTTP method, unknown URL, ...), which would otherwise use Spring's default format.
 * Messages are written in the request's language (Accept-Language, English by default): see Texts.
 */
@RestControllerAdvice
public class ApiErrorHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiErrorHandler.class);

    private final Texts texts;

    public ApiErrorHandler(Texts texts) {
        this.texts = texts;
    }

    // 400 with one message per invalid field, e.g. {"errors": {"price": "must be greater than or equal to 0.00"}}.
    // The validator already wrote them in the request's language.
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        Map<String, String> errors = new TreeMap<>();
        ex.getBindingResult().getFieldErrors()
                .forEach(error -> errors.putIfAbsent(error.getField(), error.getDefaultMessage()));
        return ResponseEntity.badRequest().body(Map.of("errors", errors));
    }

    // Every other error Spring MVC handles itself (malformed JSON, wrong method, unknown URL, ...)
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception ex, Object body,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return ResponseEntity.status(status).headers(headers).body(Map.of("error", messageFor(ex, status)));
    }

    // The services' own exceptions
    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<Object> handleNotFound(NotFoundException ex) {
        return error(HttpStatus.NOT_FOUND, text(ex));
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<Object> handleConflict(ConflictException ex) {
        return error(HttpStatus.CONFLICT, text(ex));
    }

    // e.g. too many orders from the same address in an hour, or too many failed logins
    @ExceptionHandler(TooManyRequestsException.class)
    public ResponseEntity<Object> handleTooManyRequests(TooManyRequestsException ex) {
        ResponseEntity.BodyBuilder response = ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS);
        if (ex.getRetryAfterSeconds() != null) {
            response.header(HttpHeaders.RETRY_AFTER, String.valueOf(ex.getRetryAfterSeconds()));
        }
        return response.body(Map.of("error", text(ex)));
    }

    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<Object> handleBadRequest(BadRequestException ex) {
        return error(HttpStatus.BAD_REQUEST, text(ex));
    }

    // One field the server found wrong (e.g. the current password): same shape as the validation errors
    @ExceptionHandler(InvalidFieldException.class)
    public ResponseEntity<Object> handleInvalidField(InvalidFieldException ex) {
        return ResponseEntity.badRequest().body(Map.of("errors", Map.of(ex.getField(), text(ex))));
    }

    // Failed login (wrong username or password, disabled account): one message for all,
    // so the response doesn't reveal which usernames exist
    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<Object> handleAuthentication(AuthenticationException ex) {
        return error(HttpStatus.UNAUTHORIZED, texts.forRequest("error.badCredentials"));
    }

    // Access checks done inside a controller or service (the URL rules in SecurityConfig
    // answer 403 themselves, before the request gets here)
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Object> handleAccessDenied(AccessDeniedException ex) {
        return error(HttpStatus.FORBIDDEN, texts.forRequest("error.accessDenied"));
    }

    // ?sort=unknownField returns 400 instead of a 500
    @ExceptionHandler({PropertyReferenceException.class, InvalidDataAccessApiUsageException.class})
    public ResponseEntity<Object> handleBadSort(RuntimeException ex) {
        Throwable cause = ex;
        while (cause != null && !(cause instanceof PropertyReferenceException)) {
            cause = cause.getCause();
        }
        if (cause == null) {
            return handleUnexpected(ex);
        }
        String property = ((PropertyReferenceException) cause).getPropertyName();
        return error(HttpStatus.BAD_REQUEST, texts.forRequest("error.unknownSortField", property));
    }

    // Safety net: a database constraint the checks in the services didn't catch returns 409, not a 500
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Object> handleConstraintViolation(DataIntegrityViolationException ex) {
        return error(HttpStatus.CONFLICT, texts.forRequest("error.dataConflict"));
    }

    // Anything unexpected: log the details for us, never send them to the client
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Object> handleUnexpected(Exception ex) {
        log.error("Unexpected error", ex);
        return error(HttpStatus.INTERNAL_SERVER_ERROR, texts.forRequest("error.internal"));
    }

    private String text(ApiException ex) {
        return texts.forRequest(ex.getCode(), ex.getArgs());
    }

    private String messageFor(Exception ex, HttpStatusCode status) {
        if (ex instanceof ResponseStatusException rse && rse.getReason() != null) {
            return rse.getReason();
        }
        if (ex instanceof HttpMessageNotReadableException) {
            return texts.forRequest("error.malformedJson");
        }
        if (ex instanceof org.springframework.web.multipart.MaxUploadSizeExceededException) {
            return texts.forRequest("error.fileTooLarge");
        }
        if (ex instanceof org.springframework.web.multipart.support.MissingServletRequestPartException missing) {
            return texts.forRequest("error.missingFilePart", missing.getRequestPartName());
        }
        if (ex instanceof MethodArgumentTypeMismatchException mismatch) {
            return texts.forRequest("error.invalidParameter", String.valueOf(mismatch.getValue()), mismatch.getName());
        }
        if (ex instanceof TypeMismatchException mismatch) {
            return texts.forRequest("error.invalidValue", String.valueOf(mismatch.getValue()), mismatch.getPropertyName());
        }
        // The common HTTP errors have their own text; the others keep the standard English phrase
        HttpStatus known = HttpStatus.resolve(status.value());
        String phrase = known != null ? known.getReasonPhrase() : "Error";
        try {
            return texts.forRequest("error.http." + status.value());
        } catch (NoSuchMessageException e) {
            return phrase;
        }
    }

    private static ResponseEntity<Object> error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("error", message));
    }
}
