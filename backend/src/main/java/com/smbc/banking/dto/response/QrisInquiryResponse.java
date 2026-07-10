package com.smbc.banking.dto.response;

import lombok.*;

import java.math.BigDecimal;

/**
 * Hasil "baca QR" sebelum bayar: info merchant/penerima yang di-resolve dari
 * nomor rekening di dalam payload. Nama diambil dari DB (bukan dari QR) supaya
 * tidak bisa dipalsukan.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QrisInquiryResponse {
    private String merchantAccountNumber;
    private String merchantName;
    private String currency;
    /** Nominal tetap (QR dinamis); null bila QR statis (nominal diisi pembayar). */
    private BigDecimal amount;
    private boolean dynamic;
}
