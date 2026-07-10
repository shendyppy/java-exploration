package com.smbc.banking.entity;

import com.smbc.banking.enums.Biller;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

/**
 * Riwayat pembayaran tagihan. Setiap pembayaran juga menorehkan baris ledger
 * (Transaction TRANSFER_OUT kategori BILLS) yang memotong Rekening Utama.
 */
@Entity
@Table(name = "bill_payments", indexes = {
        @Index(name = "idx_bills_user_id", columnList = "user_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BillPayment extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, foreignKey = @ForeignKey(name = "fk_bills_user"))
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Biller biller;

    @Column(name = "customer_id", nullable = false, length = 32)
    private String customerId;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal amount;

    /** Periode tagihan, mis. "Juli 2026". */
    @Column(nullable = false, length = 32)
    private String period;
}
