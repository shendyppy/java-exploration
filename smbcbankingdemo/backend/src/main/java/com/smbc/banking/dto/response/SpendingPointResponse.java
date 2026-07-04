package com.smbc.banking.dto.response;

import lombok.*;

import java.math.BigDecimal;

/**
 * Satu titik pada grafik "Arus Pengeluaran" — total uang keluar (TRANSFER_OUT)
 * dalam satu bulan. Grafik satu arah (pengeluaran saja), sesuai desain.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SpendingPointResponse {
    private int year;
    private int month;       // 1-12
    private String label;    // "Jul"
    private BigDecimal total; // total pengeluaran bulan itu
}
