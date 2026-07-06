package com.smbc.banking.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

/**
 * Aktifkan Spring Data JPA auditing (@CreatedDate / @LastModifiedDate).
 */
@Configuration
@EnableJpaAuditing
public class JpaAuditingConfig {
}
