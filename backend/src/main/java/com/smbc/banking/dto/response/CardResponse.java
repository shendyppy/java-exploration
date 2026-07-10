package com.smbc.banking.dto.response;

import com.smbc.banking.entity.Card;
import lombok.*;

import java.math.BigDecimal;

/**
 * Representasi kartu yang aman untuk dikirim ke klien.
 *
 * {@code maskedNumber} sudah termasuk masking bagian tengah — PAN utuh tidak
 * pernah meninggalkan server. {@code expiry} diformat "MM/YY".
 *
 * {@code dailyLimit} & {@code dailySpent} membaca dari kartu + ledger agar FE
 * bisa menampilkan progres limit harian secara real (bukan state lokal).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CardResponse {
    private Long id;
    private String maskedNumber;   // "5312 •••• •••• 4821"
    private String network;        // "VISA"
    private String cardType;       // "DEBIT"
    private String productName;    // "SMBC Platinum"
    private String holderName;     // "ANDI WIJAYA"
    private String expiry;         // "09/29"
    private String status;         // "ACTIVE"
    private String accountNumber;  // rekening yang tertaut
    private String currency;       // mata uang rekening tertaut (mis. "IDR")
    private BigDecimal dailyLimit;  // limit transaksi harian
    private BigDecimal dailySpent;  // total TRANSFER_OUT rekening hari ini

    /** Versi tanpa perhitungan spent — untuk pemakaian di luar konteks limit. */
    public static CardResponse from(Card c) {
        return from(c, null);
    }

    /** Versi lengkap dengan pengeluaran hari ini (dihitung di layer service). */
    public static CardResponse from(Card c, BigDecimal dailySpent) {
        String masked = c.getBinPrefix() + " •••• •••• " + c.getLast4();
        String expiry = String.format("%02d/%02d", c.getExpiryMonth(), c.getExpiryYear() % 100);
        return CardResponse.builder()
                .id(c.getId())
                .maskedNumber(masked)
                .network(c.getNetwork())
                .cardType(c.getCardType().name())
                .productName(c.getProductName())
                .holderName(c.getAccount().getUser().getFullName().toUpperCase())
                .expiry(expiry)
                .status(c.getStatus().name())
                .accountNumber(c.getAccount().getAccountNumber())
                .currency(c.getAccount().getCurrency())
                .dailyLimit(c.getDailyLimit())
                .dailySpent(dailySpent)
                .build();
    }
}
