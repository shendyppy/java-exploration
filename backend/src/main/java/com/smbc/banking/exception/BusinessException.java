package com.smbc.banking.exception;

import org.springframework.http.HttpStatus;

/**
 * Base untuk error yang bisa direspons ke user (bukan bug internal).
 * Subclass boleh override statusnya.
 */
public class BusinessException extends RuntimeException {

    private final HttpStatus status;

    public BusinessException(String message, HttpStatus status) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
