package com.smbc.banking.service.otp;

import java.time.Duration;
import java.util.Optional;

/**
 * Key-value store dengan TTL untuk kebutuhan OTP:
 *  - simpan kode OTP (auto-expire),
 *  - counter percobaan verifikasi (anti brute-force),
 *  - counter rate-limit pengiriman OTP.
 *
 * Implementasi dipilih per Spring profile (konsisten dengan {@link com.smbc.banking.service.sms.SmsSender}):
 *  - local  → {@link InMemoryOtpStore} (tidak butuh server Redis)
 *  - non-local → {@link RedisOtpStore} (TTL native, atomic INCR, shareable antar instance)
 *
 * Kenapa Redis di production: OTP TIDAK BOLEH disimpan di memori JVM. Kalau ada
 * >1 instance (load-balanced), OTP yang di-generate instance A tidak akan
 * ketemu saat verify jatuh ke instance B. Redis jadi single source of truth,
 * plus TTL & INCR-nya atomic (aman untuk rate-limit).
 */
public interface OtpStore {

    /** Simpan value dengan TTL. Kalau key sudah ada, ditimpa + TTL di-reset. */
    void save(String key, String value, Duration ttl);

    Optional<String> find(String key);

    void remove(String key);

    /**
     * Naikkan counter secara atomic. Saat pertama kali dibuat (nilai jadi 1),
     * TTL di-set = ttlIfNew. Increment berikutnya TIDAK me-reset TTL — jadi
     * window rate-limit berjalan dari kejadian pertama.
     *
     * @return nilai counter setelah dinaikkan.
     */
    long increment(String key, Duration ttlIfNew);
}
