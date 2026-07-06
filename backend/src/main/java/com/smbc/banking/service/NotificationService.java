package com.smbc.banking.service;

import com.smbc.banking.dto.response.NotificationListResponse;
import com.smbc.banking.dto.response.NotificationResponse;
import com.smbc.banking.entity.Notification;
import com.smbc.banking.enums.NotificationCategory;
import com.smbc.banking.repository.NotificationRepository;
import com.smbc.banking.repository.UserRepository;
import com.smbc.banking.service.notification.NotificationBus;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/**
 * Orkestrasi notifikasi: PERSIST (repo) + PUSH LIVE (bus).
 *
 * notify() pakai Propagation.REQUIRED → ikut txn pemanggil:
 *  - Dipanggil dari TransferService.execute (@Transactional) → baris notifikasi commit
 *    atomik bersama ledger. Kalau transfer rollback, notifikasi juga rollback
 *    (tidak ada notifikasi "hantu" untuk transfer yang gagal).
 *
 * getReferenceById(userId) → Hibernate proxy (tanpa SELECT) cuma buat FK,
 * efisien & aman dari masalah lazy-load (open-in-view=false).
 */
@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final NotificationBus bus;

    @Transactional(propagation = Propagation.REQUIRED)
    public NotificationResponse notify(Long userId, NotificationCategory category,
                                       String title, String body, String refId) {
        Notification n = Notification.builder()
                .user(userRepository.getReferenceById(userId))
                .category(category)
                .title(title)
                .body(body)
                .refId(refId)
                .build();
        notificationRepository.save(n);
        NotificationResponse resp = NotificationResponse.from(n);
        bus.push(userId, resp);   // best-effort; bus menelan IOException per-emitter
        return resp;
    }

    @Transactional(readOnly = true)
    public NotificationListResponse listForUser(Long userId) {
        List<NotificationResponse> items = notificationRepository
                .findTop50ByUser_IdOrderByCreatedAtDesc(userId).stream()
                .map(NotificationResponse::from)
                .toList();
        long unread = notificationRepository.countByUser_IdAndReadAtIsNull(userId);
        return NotificationListResponse.builder().items(items).unreadCount(unread).build();
    }

    @Transactional
    public int markAllRead(Long userId) {
        return notificationRepository.markAllRead(userId, Instant.now());
    }
}
