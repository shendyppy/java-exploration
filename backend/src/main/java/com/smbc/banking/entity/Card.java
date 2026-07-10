package com.smbc.banking.entity;

import com.smbc.banking.enums.CardStatus;
import com.smbc.banking.enums.CardType;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

/**
 * Kartu (debit/kredit) yang tertaut ke sebuah rekening.
 *
 * KEAMANAN (PCI-DSS mindset): kita TIDAK menyimpan PAN (nomor kartu) lengkap.
 * Hanya {@code binPrefix} (6 digit pertama secara umum, di sini 4 untuk demo)
 * dan {@code last4} yang boleh disimpan/ditampilkan. Bagian tengah selalu
 * di-mask. Ini mencegah kebocoran nomor kartu utuh dari database/log.
 */
@Entity
@Table(name = "cards", indexes = {
        @Index(name = "idx_cards_account_id", columnList = "account_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Card extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false, foreignKey = @ForeignKey(name = "fk_cards_account"))
    private Account account;

    @Enumerated(EnumType.STRING)
    @Column(name = "card_type", nullable = false, length = 20)
    private CardType cardType;

    /** Jaringan pembayaran, mis. "VISA", "Mastercard". */
    @Column(nullable = false, length = 20)
    private String network;

    /** Nama produk yang tampil di kartu, mis. "SMBC Platinum". */
    @Column(name = "product_name", nullable = false, length = 40)
    private String productName;

    /** 4 digit awal (BIN) — aman ditampilkan. */
    @Column(name = "bin_prefix", nullable = false, length = 4)
    private String binPrefix;

    /** 4 digit akhir — aman ditampilkan. */
    @Column(nullable = false, length = 4)
    private String last4;

    @Column(name = "expiry_month", nullable = false)
    private int expiryMonth;

    @Column(name = "expiry_year", nullable = false)
    private int expiryYear;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private CardStatus status = CardStatus.ACTIVE;

    /**
     * Limit transaksi harian kartu (dalam mata uang rekening tertaut).
     *
     * KENAPA scale 0: nilai uang rupiah utuh, tidak butuh desimal. Default 10 jt
     * mengikuti slider default di FE. Diterapkan oleh {@code CardLimitService}
     * terhadap SEMUA pengeluaran (TRANSFER_OUT) dari rekening tertaut kartu ini.
     *
     * Skala 4 dipertahankan di kolon demi konsistensi presisi dengan kolom uang
     * lain; nilai bisnis tetap bilangan bulat.
     */
    @Column(name = "daily_limit", precision = 19, scale = 4)
    @Builder.Default
    private BigDecimal dailyLimit = new BigDecimal("10000000");
}
