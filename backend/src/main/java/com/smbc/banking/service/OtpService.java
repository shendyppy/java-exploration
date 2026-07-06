package com.smbc.banking.service;

import com.smbc.banking.exception.BusinessException;
import com.smbc.banking.exception.InvalidOtpException;
import com.smbc.banking.service.otp.OtpStore;
import com.smbc.banking.service.sms.SmsSender;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;

/**
 * OTP untuk otorisasi transfer.
 *
 * Storage: {@link OtpStore} (Redis di production, in-memory di local). Bukan lagi
 * ConcurrentHashMap langsung — supaya aman multi-instance dan TTL native.
 *
 * Proteksi yang diterapkan:
 *  - RATE LIMIT kirim: max N OTP per window per nomor (cegah SMS bombing / abuse biaya).
 *  - ANTI BRUTE-FORCE verify: max M percobaan salah → OTP dihanguskan, wajib minta baru.
 *  - SEKALI PAKAI: OTP dihapus begitu berhasil diverifikasi.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class OtpService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final SmsSender smsSender;
    private final OtpStore store;

    @Value("${app.otp.ttl-seconds:300}")
    private long ttlSeconds;

    @Value("${app.otp.max-verify-attempts:5}")
    private int maxVerifyAttempts;

    @Value("${app.otp.rate-limit-max:3}")
    private int rateLimitMax;

    @Value("${app.otp.rate-limit-window-seconds:300}")
    private long rateLimitWindowSeconds;

    /**
     * Generate OTP, kirim via SmsSender, lalu simpan.
     *
     * Urutan penting:
     *  1. cek rate-limit (lempar 429 kalau lewat),
     *  2. KIRIM DULU (kalau provider gagal → error naik, OTP tidak jadi disimpan),
     *  3. baru simpan + reset counter percobaan verify.
     *
     * @return OTP yang di-generate (dipakai caller untuk mode dev; jangan
     *         diekspos ke response di production).
     */
    public String generateAndSend(String phoneNumber, String idempotencyKey) {
        long sentInWindow = store.increment(rateLimitKey(phoneNumber),
                Duration.ofSeconds(rateLimitWindowSeconds));
        if (sentInWindow > rateLimitMax) {
            throw new BusinessException(
                    "Terlalu banyak permintaan OTP. Coba lagi dalam beberapa menit.",
                    HttpStatus.TOO_MANY_REQUESTS);
        }

        String otp = String.format("%06d", RANDOM.nextInt(1_000_000));
        String message = "Kode OTP transfer SMBC Anda: " + otp
                + " (berlaku " + (ttlSeconds / 60) + " menit).";

        smsSender.send(phoneNumber, message); // melempar kalau gagal (non-local)

        store.save(otpKey(phoneNumber, idempotencyKey), otp, Duration.ofSeconds(ttlSeconds));
        store.remove(attemptsKey(phoneNumber, idempotencyKey)); // OTP baru → reset percobaan
        return otp;
    }

    public void verify(String phoneNumber, String idempotencyKey, String submittedOtp) {
        if (submittedOtp == null || submittedOtp.isBlank()) {
            throw new InvalidOtpException("OTP wajib diisi");
        }

        String otpKey = otpKey(phoneNumber, idempotencyKey);
        String stored = store.find(otpKey)
                .orElseThrow(() -> new InvalidOtpException("OTP tidak ditemukan atau sudah kadaluarsa"));

        if (!stored.equals(submittedOtp)) {
            long attempts = store.increment(attemptsKey(phoneNumber, idempotencyKey),
                    Duration.ofSeconds(ttlSeconds));
            if (attempts >= maxVerifyAttempts) {
                store.remove(otpKey);
                store.remove(attemptsKey(phoneNumber, idempotencyKey));
                throw new InvalidOtpException("OTP terkunci karena terlalu banyak percobaan salah. Minta OTP baru.");
            }
            long remaining = maxVerifyAttempts - attempts;
            throw new InvalidOtpException("OTP salah. Sisa percobaan: " + remaining);
        }

        // Sukses → sekali pakai, hapus OTP + counter
        store.remove(otpKey);
        store.remove(attemptsKey(phoneNumber, idempotencyKey));
    }

    private String otpKey(String phone, String idem) {
        return "otp:v:" + phone + ":" + idem;
    }

    private String attemptsKey(String phone, String idem) {
        return "otp:a:" + phone + ":" + idem;
    }

    private String rateLimitKey(String phone) {
        return "otp:rl:" + phone;
    }
}
