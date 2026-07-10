package com.smbc.banking.entity;

import com.smbc.banking.enums.DepositStatus;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Deposito berjangka. Saat dibuka: pokok (principal) didebit dari Rekening Utama,
 * bunga dikunci di awal (ratePercent p.a.), cair saat maturityAt.
 * Bunga sederhana pro-rata: interest = principal × rate% × (tenor/12).
 */
@Entity
@Table(name = "deposits", indexes = {
        @Index(name = "idx_deposits_user_id", columnList = "user_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Deposit extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, foreignKey = @ForeignKey(name = "fk_deposits_user"))
    private User user;

    /** Rekening sumber pokok (Rekening Utama). */
    @Column(name = "source_account", nullable = false, length = 20)
    private String sourceAccount;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal principal;

    @Column(name = "tenor_months", nullable = false)
    private int tenorMonths;

    /** Suku bunga p.a. dalam persen (mis. 4.50). */
    @Column(name = "rate_percent", nullable = false, precision = 6, scale = 2)
    private BigDecimal ratePercent;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal interest;

    @Column(name = "total_payout", nullable = false, precision = 19, scale = 4)
    private BigDecimal totalPayout;

    @Column(name = "start_at", nullable = false)
    private Instant startAt;

    @Column(name = "maturity_at", nullable = false)
    private Instant maturityAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private DepositStatus status = DepositStatus.ACTIVE;
}
