package com.smbc.banking.service.sms;

import com.smbc.banking.exception.BusinessException;
import com.twilio.rest.api.v2010.account.Message;
import com.twilio.type.PhoneNumber;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Production/non-local: kirim SMS via Twilio.
 *
 * Beda penting dengan versi lama: kalau Twilio gagal, kita LEMPAR error
 * (bukan ditelan). Jadi kalau provider down, user dapat pesan jujur
 * "gagal kirim OTP" dan bisa retry — bukan diam-diam gagal lalu nyangkut.
 */
@Slf4j
@Component
@Profile("!local")
public class TwilioSmsSender implements SmsSender {

    @Value("${app.twilio.from-number}")
    private String fromNumber;

    @Override
    public void send(String toPhoneNumber, String message) {
        try {
            Message.creator(
                    new PhoneNumber(toPhoneNumber),
                    new PhoneNumber(fromNumber),
                    message
            ).create();
        } catch (Exception e) {
            log.error("Twilio gagal kirim SMS ke {}: {}", toPhoneNumber, e.getMessage());
            throw new BusinessException(
                    "Gagal mengirim OTP saat ini. Silakan coba lagi beberapa saat.",
                    HttpStatus.SERVICE_UNAVAILABLE);
        }
    }
}
