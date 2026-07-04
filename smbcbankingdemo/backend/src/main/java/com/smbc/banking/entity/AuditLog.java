package com.smbc.banking.entity;

import jakarta.persistence.*;
import lombok.*;

/**
 * Audit log: siapa melakukan apa, kapan, dari IP mana.
 * Ini wajib di dunia banking (regulasi OJK, PCI-DSS, dll).
 * Sifatnya WRITE-ONLY: jangan pernah update/delete.
 */
@Entity
@Table(name = "audit_logs", indexes = {
        @Index(name = "idx_audit_actor", columnList = "actor_id"),
        @Index(name = "idx_audit_created_at", columnList = "created_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuditLog extends BaseEntity {

    @Column(name = "actor_id")
    private Long actorId;

    @Column(name = "actor_email", length = 150)
    private String actorEmail;

    @Column(nullable = false, length = 50)
    private String action;         // e.g. "TRANSFER_INITIATED"

    @Column(name = "resource_type", length = 50)
    private String resourceType;   // e.g. "Account"

    @Column(name = "resource_id", length = 50)
    private String resourceId;

    @Column(name = "ip_address", length = 45)
    private String ipAddress;

    @Column(length = 500)
    private String details;
}
