package com.smbc.banking.dto.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.math.BigDecimal;

/**
 * Body ubah limit transaksi harian kartu.
 *
 * Batas min/max mengikuti rentang slider di FE (Rp 10rb s.d. Rp 50 jt) supaya
 * tidak mungkin menyimpan nilai di luar jangkauan UI. Validasi bean di sini
 * menjadi sumber kebenaran tunggal — controller cukup @Valid.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CardLimitRequest {

    @NotNull
    @DecimalMin("10000")
    @DecimalMax("50000000")
    private BigDecimal dailyLimit;
}
