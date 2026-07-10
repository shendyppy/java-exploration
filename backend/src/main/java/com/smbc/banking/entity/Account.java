package com.smbc.banking.entity;

import com.smbc.banking.enums.AccountCategory;
import com.smbc.banking.enums.AccountStatus;
import com.smbc.banking.enums.AccountType;
import com.smbc.banking.enums.AutoSaveRule;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Rekening bank.
 *
 * KENAPA BigDecimal, bukan double?
 * Karena double punya floating-point precision issue.
 * 0.1 + 0.2 di Java = 0.30000000000000004. Untuk uang, itu FATAL.
 * BigDecimal = arbitrary precision, aman untuk kalkulasi finansial.
 */
@Entity
@Table(name = "accounts", indexes = {
        @Index(name = "idx_accounts_number", columnList = "account_number", unique = true),
        @Index(name = "idx_accounts_user_id", columnList = "user_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Account extends BaseEntity {

    @Column(name = "account_number", nullable = false, unique = true, length = 20)
    private String accountNumber;

    /**
     * Many-to-One: banyak Account bisa dimiliki satu User.
     * FetchType.LAZY penting: jangan auto-load User tiap kali kita ambil Account.
     */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, foreignKey = @ForeignKey(name = "fk_accounts_user"))
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "account_type", nullable = false, length = 20)
    private AccountType accountType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private AccountStatus status = AccountStatus.ACTIVE;

    /**
     * Saldo: precision 19, scale 4 → cukup untuk trilyunan rupiah dengan 4 desimal.
     * Skala 4 lazim di banking (mata uang tertentu punya sub-cent, plus rounding buffer).
     */
    @Column(nullable = false, precision = 19, scale = 4)
    @Builder.Default
    private BigDecimal balance = BigDecimal.ZERO;

    @Column(length = 3, nullable = false)
    @Builder.Default
    private String currency = "IDR";

    /**
     * Kategori: MAIN (rekening inti, maks 1/user) atau POCKET (sub-rekening
     * tabungan tujuan, wajib bernama). Default MAIN menjaga kompatibilitas data
     * lama yang tak memiliki kategori.
     */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private AccountCategory category = AccountCategory.MAIN;

    /** Nama pocket (mis. "Liburan"). Null untuk rekening utama. */
    @Column(length = 60)
    private String name;

    /** Target nabung pocket (opsional) — untuk progress bar. Null untuk rekening utama. */
    @Column(name = "target_amount", precision = 19, scale = 4)
    private BigDecimal targetAmount;

    /**
     * Ikon pocket pilihan user (kunci ikon Ionicons, mis. "airplane"). Null → FE
     * menurunkan ikon dari nama pocket. Null untuk rekening utama.
     */
    @Column(name = "icon_key", length = 40)
    private String iconKey;

    /**
     * Aturan auto-save pocket. NONE (default) = tanpa penjadwalan. Bila aktif,
     * {@code AutoSaveService} memindah {@link #autoSaveAmount} dari MAIN → pocket
     * setiap interval, dijadwalkan lewat {@link #autoSaveNextRunAt}.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "auto_save_rule", nullable = false, length = 20)
    @Builder.Default
    private AutoSaveRule autoSaveRule = AutoSaveRule.NONE;

    /** Nominal auto-save per eksekusi. Null bila {@link #autoSaveRule} = NONE. */
    @Column(name = "auto_save_amount", precision = 19, scale = 4)
    private BigDecimal autoSaveAmount;

    /** Waktu eksekusi auto-save berikutnya. Null bila tak terjadwal. */
    @Column(name = "auto_save_next_run_at")
    private Instant autoSaveNextRunAt;

    public void credit(BigDecimal amount) {
        this.balance = this.balance.add(amount);
    }

    public void debit(BigDecimal amount) {
        this.balance = this.balance.subtract(amount);
    }

    public boolean canDebit(BigDecimal amount) {
        return this.status == AccountStatus.ACTIVE
                && this.balance.compareTo(amount) >= 0;
    }
}
