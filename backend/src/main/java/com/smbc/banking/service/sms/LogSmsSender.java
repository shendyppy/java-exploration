package com.smbc.banking.service.sms;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Dev/local: tidak kirim SMS beneran. Cukup log supaya developer bisa lihat isinya.
 * Aktif HANYA di profile "local" — tidak akan ke-load di production.
 */
@Slf4j
@Component
@Profile("local")
public class LogSmsSender implements SmsSender {

    @Override
    public void send(String toPhoneNumber, String message) {
        log.info("[DEV-SMS] ke {} :: {}", toPhoneNumber, message);
    }
}
