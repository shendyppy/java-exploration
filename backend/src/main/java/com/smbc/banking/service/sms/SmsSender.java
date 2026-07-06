package com.smbc.banking.service.sms;

/**
 * Abstraksi pengiriman SMS. Implementasinya dipilih per Spring profile:
 *  - local/dev  → {@link LogSmsSender}  (tidak kirim beneran, tampilkan di log)
 *  - selain itu → {@link TwilioSmsSender} (kirim via Twilio, gagal = error eksplisit)
 *
 * Dengan begini OtpService tidak perlu tahu provider mana yang dipakai,
 * dan tidak ada lagi "swallow exception diam-diam" yang bikin OTP seolah terkirim.
 */
public interface SmsSender {

    /**
     * @throws com.smbc.banking.exception.BusinessException kalau provider gagal kirim.
     *         WAJIB dilempar (bukan ditelan) supaya caller bisa balikin error ke user.
     */
    void send(String toPhoneNumber, String message);
}
