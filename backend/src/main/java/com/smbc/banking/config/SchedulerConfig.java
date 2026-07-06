package com.smbc.banking.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Aktifkan @Scheduled (dipakai heartbeat SSE NotificationBus).
 * Spring Boot auto-config TaskScheduler satu thread pool default — cukup untuk heartbeat.
 */
@Configuration
@EnableScheduling
public class SchedulerConfig {
}
