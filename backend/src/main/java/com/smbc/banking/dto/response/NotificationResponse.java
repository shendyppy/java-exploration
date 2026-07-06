package com.smbc.banking.dto.response;

import com.smbc.banking.entity.Notification;
import lombok.*;

import java.time.Instant;

/**
 * Hanya primitif — TIDAK pernah traverse relasi lazy (notification.user) saat serialisasi,
 * karena open-in-view=false. Data aman sudah di-flatten di sini.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class NotificationResponse {
    private Long id;
    private String category;
    private String title;
    private String body;
    private String refId;
    private boolean read;
    private Instant createdAt;

    public static NotificationResponse from(Notification n) {
        return NotificationResponse.builder()
                .id(n.getId())
                .category(n.getCategory() != null ? n.getCategory().name() : null)
                .title(n.getTitle())
                .body(n.getBody())
                .refId(n.getRefId())
                .read(n.getReadAt() != null)
                .createdAt(n.getCreatedAt())
                .build();
    }
}
