package com.smbc.banking.dto.request;

import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;

/** Body buka deposito. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OpenDepositRequest {

    @NotNull
    @DecimalMin(value = "1000000.00", message = "Deposito minimal Rp 1.000.000")
    @Digits(integer = 15, fraction = 4)
    private BigDecimal amount;

    /** Tenor bulan: 3, 6, atau 12 (divalidasi di service). */
    @NotNull
    private Integer tenorMonths;
}
