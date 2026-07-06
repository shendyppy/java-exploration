package com.smbc.banking.service.notification;

import com.smbc.banking.dto.response.NotificationResponse;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Implementasi NotificationBus untuk profile {@code local} (single instance).
 * Deliver langsung ke emitter lokal — tak perlu relay antar instance.
 */
@Component
@Profile("local")
public class InMemoryNotificationBus extends SseEmitterSupport implements NotificationBus {

    @Override
    public SseEmitter register(Long userId) {
        return newEmitter(userId);
    }

    @Override
    public void push(Long userId, NotificationResponse event) {
        dispatch(userId, event);
    }
}
