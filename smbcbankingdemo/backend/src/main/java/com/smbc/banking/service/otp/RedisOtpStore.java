package com.smbc.banking.service.otp;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Optional;

/**
 * Implementasi OtpStore berbasis Redis (production/non-local).
 * StringRedisTemplate auto-dikonfigurasi Spring Boot dari spring.data.redis.*
 */
@Component
@Profile("!local")
@RequiredArgsConstructor
public class RedisOtpStore implements OtpStore {

    private final StringRedisTemplate redis;

    @Override
    public void save(String key, String value, Duration ttl) {
        redis.opsForValue().set(key, value, ttl); // SET key value EX ttl
    }

    @Override
    public Optional<String> find(String key) {
        return Optional.ofNullable(redis.opsForValue().get(key));
    }

    @Override
    public void remove(String key) {
        redis.delete(key);
    }

    @Override
    public long increment(String key, Duration ttlIfNew) {
        Long value = redis.opsForValue().increment(key); // INCR (atomic)
        if (value != null && value == 1L) {
            redis.expire(key, ttlIfNew); // set TTL hanya saat key baru dibuat
        }
        return value == null ? 0L : value;
    }
}
