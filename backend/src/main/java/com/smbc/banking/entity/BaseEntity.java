package com.smbc.banking.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;

/**
 * Kolom umum untuk semua entity: id, createdAt, updatedAt, version (optimistic lock).
 *
 * @MappedSuperclass: field-nya di-inherit tapi class ini bukan tabel sendiri.
 * @EntityListeners(AuditingEntityListener): Spring auto-isi createdAt/updatedAt.
 * @Version: optimistic locking — hindari race condition saat 2 request update baris sama.
 */
@Getter
@Setter
@MappedSuperclass
@EntityListeners(AuditingEntityListener.class)
public abstract class BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private Long version;
}
