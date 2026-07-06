package com.smbc.banking.controller;

import com.smbc.banking.dto.response.ApiResponse;
import com.smbc.banking.dto.response.NotificationListResponse;
import com.smbc.banking.entity.User;
import com.smbc.banking.exception.BusinessException;
import com.smbc.banking.repository.UserRepository;
import com.smbc.banking.service.NotificationService;
import com.smbc.banking.service.notification.NotificationBus;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Notifikasi: daftar (dipersistensi) + stream real-time (SSE).
 *
 * SSE + JWT: GET /stream membawa header Authorization (FE pakai fetch+ReadableStream,
 * bukan EventSource). Filter set SecurityContext di request awal → @AuthenticationPrincipal
 * ter-resolve sebelum async. Tidak perlu ubah SecurityConfig/filter. Lihat lib/sse.ts (FE).
 */
@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;
    private final NotificationBus bus;
    private final UserRepository userRepository;

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@AuthenticationPrincipal String email) {
        return bus.register(resolveUserId(email));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<NotificationListResponse>> list(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(ApiResponse.ok(notificationService.listForUser(resolveUserId(email))));
    }

    @PostMapping("/read")
    public ResponseEntity<ApiResponse<Integer>> markRead(@AuthenticationPrincipal String email) {
        int updated = notificationService.markAllRead(resolveUserId(email));
        return ResponseEntity.ok(ApiResponse.ok(updated, "Ditandai dibaca"));
    }

    private Long resolveUserId(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BusinessException("User tidak ditemukan", HttpStatus.NOT_FOUND));
        return user.getId();
    }
}
