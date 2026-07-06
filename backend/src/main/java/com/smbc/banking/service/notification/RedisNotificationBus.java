package com.smbc.banking.service.notification;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smbc.banking.dto.response.NotificationResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Implementasi NotificationBus untuk profile {@code !local} (multi-instance, Redis).
 *
 * Penting di multi-instance: emitter user terdaftar di instance A, tapi push terjadi
 * di instance B (request transfer masuk ke B). Tanpa relay, event tak pernah sampai.
 * Maka {@code push} HANYA publish ke channel Redis; sebuah MessageListener (lihat
 * {@code NotificationRedisConfig}) di setiap instance yang terima lalu dispatch lokal
 * ke emitter miliknya. Ini pola "publish sekali, deliver di mana-mana" tanpa echo loop.
 */
@Slf4j
@Component
@Profile("!local")
@RequiredArgsConstructor
public class RedisNotificationBus extends SseEmitterSupport implements NotificationBus {

    public static final String CHANNEL = "smbc:notifications";

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper;

    @Override
    public SseEmitter register(Long userId) {
        return newEmitter(userId);
    }

    @Override
    public void push(Long userId, NotificationResponse event) {
        try {
            String json = objectMapper.writeValueAsString(new Envelope(userId, event));
            redis.convertAndSend(CHANNEL, json);
        } catch (Exception e) {
            // Push live = best-effort. Persistensi notifikasi tetap aman (di NotificationService).
            log.warn("Gagal publish notifikasi ke Redis: {}", e.toString());
        }
    }

    /** Dipanggil oleh MessageListener setelah terima pesan dari channel. */
    public void onMessage(String json) {
        try {
            Envelope env = objectMapper.readValue(json, Envelope.class);
            if (env.userId() != null && env.event() != null) {
                dispatch(env.userId(), env.event());
            }
        } catch (Exception e) {
            log.warn("Gagal decode notifikasi dari Redis: {}", e.toString());
        }
    }

    /** Sampul pesan pub/sub: untuk user mana + event-nya. */
    public record Envelope(Long userId, NotificationResponse event) {}
}
