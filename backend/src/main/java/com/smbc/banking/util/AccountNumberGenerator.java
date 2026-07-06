package com.smbc.banking.util;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;

/**
 * Generator sederhana untuk demo. Di production:
 *  - Pakai sequence DB atau BIN + check digit (Luhn) yang deterministik.
 *  - Pastikan uniqueness dengan constraint DB.
 */
@Component
public class AccountNumberGenerator {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String PREFIX = "800";  // "SMBC-ish" prefix

    public String generate() {
        StringBuilder sb = new StringBuilder(PREFIX);
        for (int i = 0; i < 10; i++) {
            sb.append(RANDOM.nextInt(10));
        }
        return sb.toString();
    }
}
