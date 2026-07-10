package com.smbc.banking.entity;

import com.smbc.banking.enums.SpendingCategory;
import com.smbc.banking.enums.TransactionStatus;
import com.smbc.banking.enums.TransactionType;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

/**
 * Baris ledger transaksi.
 * Untuk transfer, kita bikin 2 row: TRANSFER_OUT (dari sender) + TRANSFER_IN (utk receiver),
 * dihubungkan oleh referenceId yang sama.
 *
 * Ledger DIWAJIBKAN append-only di dunia perbankan (regulasi + audit trail).
 * Kalau transaksi salah, jangan DELETE — bikin transaksi baru dengan status REVERSED.
 */
@Entity
@Table(name = "transactions", indexes = {
        @Index(name = "idx_tx_reference", columnList = "reference_id"),
        @Index(name = "idx_tx_account_id", columnList = "account_id"),
        @Index(name = "idx_tx_created_at", columnList = "created_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Transaction extends BaseEntity {

    /**
     * ID logis (idempotency key + referensi pair transfer_in/out).
     * Contoh: UUID.
     */
    @Column(name = "reference_id", nullable = false, length = 64)
    private String referenceId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false, foreignKey = @ForeignKey(name = "fk_tx_account"))
    private Account account;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TransactionType type;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TransactionStatus status;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal amount;

    @Column(name = "balance_after", nullable = false, precision = 19, scale = 4)
    private BigDecimal balanceAfter;

    @Column(name = "counterparty_account", length = 20)
    private String counterpartyAccount;

    @Column(length = 255)
    private String description;

    /**
     * Kategori pengeluaran (analitik Insights). Diisi pada TRANSFER_OUT; null untuk
     * pemasukan (TRANSFER_IN) dan data lama.
     */
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private SpendingCategory category;
}
