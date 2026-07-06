package com.smbc.banking.service.otp;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Implementasi OtpStore in-memory untuk profile local (tanpa Redis).
 *
 * CATATAN: hanya cocok untuk single instance / dev. Expiry dicek manual saat
 * baca (lazy) — tidak ada thread cleanup, tapi cukup karena entri kadaluarsa
 * otomatis dianggap tidak ada.
 */
@Component
@Profile("local")
public class InMemoryOtpStore implements OtpStore {

    private record Value(String data, Instant expiresAt) {}
    private record Counter(AtomicLong count, Instant expiresAt) {}

    private final Map<String, Value> values = new ConcurrentHashMap<>();
    private final Map<String, Counter> counters = new ConcurrentHashMap<>();

    @Override
    public void save(String key, String value, Duration ttl) {
        values.put(key, new Value(value, Instant.now().plus(ttl)));
    }

    @Override
    public Optional<String> find(String key) {
        Value v = values.get(key);
        if (v == null) return Optional.empty();
        if (v.expiresAt().isBefore(Instant.now())) {
            values.remove(key);
            return Optional.empty();
        }
        return Optional.of(v.data());
    }

    @Override
    public void remove(String key) {
        values.remove(key);
        counters.remove(key);
    }

    @Override
    public long increment(String key, Duration ttlIfNew) {
        Counter updated = counters.compute(key, (k, existing) -> {
            Instant now = Instant.now();
            if (existing == null || existing.expiresAt().isBefore(now)) {
                return new Counter(new AtomicLong(1), now.plus(ttlIfNew));
            }
            existing.count().incrementAndGet();
            return existing;
        });
        return updated.count().get();
    }
}
