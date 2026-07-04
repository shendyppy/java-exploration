package com.smbc.banking.dto.response;

import lombok.*;

import java.math.BigDecimal;

/**
 * Ringkasan arus kas satu rekening dalam satu bulan:
 * total pemasukan (TRANSFER_IN) vs pengeluaran (TRANSFER_OUT).
 * Dipakai panel perbandingan di halaman Mutasi.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MonthlySummaryResponse {
    private String month;       // "2026-07"
    private BigDecimal totalIn;
    private BigDecimal totalOut;
}
