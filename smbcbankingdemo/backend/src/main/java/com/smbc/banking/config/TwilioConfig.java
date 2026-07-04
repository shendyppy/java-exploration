package com.smbc.banking.config;

import com.twilio.Twilio;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/**
 * Twilio.init global — dipanggil sekali saat aplikasi start.
 *
 * Hanya aktif di profile NON-local. Di local kita pakai LogSmsSender, jadi
 * tidak perlu init Twilio dengan credentials dummy (itu yang dulu bikin warning
 * "invalid username" muncul terus).
 */
@Slf4j
@Configuration
@Profile("!local")
public class TwilioConfig {

    @Value("${app.twilio.account-sid}")
    private String accountSid;

    @Value("${app.twilio.auth-token}")
    private String authToken;

    @PostConstruct
    void init() {
        try {
            Twilio.init(accountSid, authToken);
            log.info("Twilio initialized (sid={}...)", accountSid.substring(0, Math.min(6, accountSid.length())));
        } catch (Exception e) {
            log.warn("Twilio init gagal (mungkin dev credentials): {}", e.getMessage());
        }
    }
}
