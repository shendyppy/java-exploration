package com.smbc.banking.dto.request;

import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;

/** Body top-up / tarik pocket. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PocketMoveRequest {

    @NotNull
    @DecimalMin(value = "1.00", message = "Nominal minimal 1")
    @Digits(integer = 15, fraction = 4)
    private BigDecimal amount;
}
