package com.smbc.banking.service.notification;

import com.smbc.banking.dto.response.NotificationResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.Map;

/**
 * Shared logic SSE: registry emitter per user + register (dengan cleanup callback)
 * + dispatch lokal + heartbeat periodik. Dipakai baik InMemory maupun Redis bus,
 * sehingga lifecycle emitter (anti-leak) ditulis sekali.
 *
 * Anti-leak: emitter dihapus dari registry pada onCompletion/onTimeout/onError,
 * saat IOException saat dispatch, dan saat heartbeat gagal kirim. Tanpa ini,
 * koneksi mati tanpa TCP FIN (laptop ditutup, wifi putus) akan menumpuk.
 */
@Slf4j
public abstract class SseEmitterSupport {

    /** Idle timeout 30 menit — container akan reaps koneksi nganggung. */
    protected static final long EMITTER_TIMEOUT_MS = 30L * 60 * 1000;

    protected final Map<Long, CopyOnWriteArrayList<SseEmitter>> emitters = new ConcurrentHashMap<>();

    /** Buat emitter, daftarkan ke list user, pasang cleanup, kirim frame pembuka. */
    protected SseEmitter newEmitter(Long userId) {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT_MS);
        CopyOnWriteArrayList<SseEmitter> list = emitters.computeIfAbsent(userId, k -> new CopyOnWriteArrayList<>());
        list.add(emitter);
        Runnable remove = () -> list.remove(emitter);
        emitter.onCompletion(remove);
        emitter.onTimeout(remove);
        emitter.onError(e -> remove.run());
        try {
            // Frame pembuka agar FE segera tahu stream hidup (tanpa harus nunggu event).
            emitter.send(SseEmitter.event().comment("connected"));
        } catch (IOException ignore) {
            // Klien langsung pergi — biar callback onError yang bersihkan.
        }
        return emitter;
    }

    /** Kirim event ke semua koneksi aktif milik userId; buang yang mati. */
    protected void dispatch(Long userId, NotificationResponse event) {
        CopyOnWriteArrayList<SseEmitter> list = emitters.get(userId);
        if (list == null || list.isEmpty()) return;
        for (SseEmitter emitter : list) {
            try {
                emitter.send(SseEmitter.event()
                        .name("notification")
                        .data(event, MediaType.APPLICATION_JSON));
            } catch (IOException | IllegalStateException e) {
                list.remove(emitter);
            }
        }
    }

    /**
     * Heartbeat tiap 25 detik: ping semua koneksi supaya koneksi mati (yang tidak
     * kirim FIN) cepat ketahuan lewat IOException → dibersihkan. Tanpa ini, emitter
     * cuma dibersihkan saat push berikutnya atau timeout 30 menit.
     */
    @Scheduled(fixedDelay = 25_000)
    public void heartbeat() {
        for (CopyOnWriteArrayList<SseEmitter> list : emitters.values()) {
            for (SseEmitter emitter : list) {
                try {
                    emitter.send(SseEmitter.event().comment("keep-alive"));
                } catch (IOException | IllegalStateException e) {
                    list.remove(emitter);
                }
            }
        }
    }
}
