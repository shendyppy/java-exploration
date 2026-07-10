package com.smbc.banking.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

/**
 * Patungan (split bill). Kontak teman = demo di sisi FE, jadi entity hanya menyimpan
 * ringkasan: total, jumlah orang, per-orang, dan berapa yang sudah bayar (ditandai manual).
 */
@Entity
@Table(name = "split_bills", indexes = {
        @Index(name = "idx_splits_user_id", columnList = "user_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SplitBill extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, foreignKey = @ForeignKey(name = "fk_splits_user"))
    private User user;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(name = "total_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal totalAmount;

    @Column(name = "participant_count", nullable = false)
    private int participantCount;

    @Column(name = "per_person", nullable = false, precision = 19, scale = 4)
    private BigDecimal perPerson;

    /** Berapa orang yang sudah bayar (termasuk pembuat = mulai dari 1). */
    @Column(name = "paid_count", nullable = false)
    @Builder.Default
    private int paidCount = 1;
}
