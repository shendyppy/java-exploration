package com.smbc.banking.service.notification;

import com.smbc.banking.dto.response.NotificationResponse;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Mekanisme push notifikasi real-time ke klien yang sedang terhubung.
 *
 * Hanya mengurus "live fan-out" ke koneksi SSE aktif — PERSISTENSI notifikasi
 * (supaya awet lewat reload) ditangani NotificationService. Pemisahan ini
 * sengaja: push live = best-effort, persist = source of truth.
 *
 * Dua implementasi mengikuti pola provider profile (sama kayak OtpStore/SmsSender):
 *  - {@code local}    → {@link InMemoryNotificationBus} (single instance, langsung deliver)
 *  - {@code !local}   → {@link RedisNotificationBus} (multi-instance via Redis pub/sub)
 */
public interface NotificationBus {

    /** Daftarkan koneksi SSE untuk userId. */
    SseEmitter register(Long userId);

    /** Dorong event ke semua koneksi aktif milik userId. */
    void push(Long userId, NotificationResponse event);
}
