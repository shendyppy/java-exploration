package com.smbc.banking.entity;

import com.smbc.banking.enums.NotificationCategory;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

/**
 * Notifikasi pengguna.
 *
 * Dipersistensi supaya tetap ada setelah reload (badge unread, riwayat) DAN
 * dikirim real-time via SSE (lihat NotificationBus). Pemisahan persist vs push:
 * data wajib awet lewat reload; push live sekadar best-effort ke koneksi aktif.
 *
 * Create-nya append-only; satu-satunya field yang berubah adalah readAt
 * (di-update lewat query markAllRead, bukan overwrite entity utuh → hemat locking).
 */
@Entity
@Table(name = "notifications", indexes = {
        @Index(name = "idx_notif_user", columnList = "user_id"),
        @Index(name = "idx_notif_read", columnList = "read_at"),
        @Index(name = "idx_notif_created", columnList = "created_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Notification extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, foreignKey = @ForeignKey(name = "fk_notif_user"))
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private NotificationCategory category;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(length = 500)
    private String body;

    /** Referensi objek terkait, mis. referenceId transaksi → FE bisa deep-link ke detail. */
    @Column(name = "ref_id", length = 64)
    private String refId;

    /** null = belum dibaca. */
    @Column(name = "read_at")
    private Instant readAt;
}
