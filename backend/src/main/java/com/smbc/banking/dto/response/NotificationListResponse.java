package com.smbc.banking.dto.response;

import lombok.*;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class NotificationListResponse {
    private List<NotificationResponse> items;
    private long unreadCount;
}
