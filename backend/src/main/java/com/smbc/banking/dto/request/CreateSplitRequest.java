package com.smbc.banking.dto.request;

import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;

/** Body buat patungan baru. participantCount = jumlah teman dipilih + 1 (kamu). */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateSplitRequest {

    @NotBlank
    @Size(max = 80)
    private String name;

    @NotNull
    @DecimalMin(value = "1.00", message = "Total minimal 1")
    @Digits(integer = 15, fraction = 4)
    private BigDecimal totalAmount;

    @NotNull
    @Min(value = 2, message = "Minimal 2 orang (kamu + 1 teman)")
    private Integer participantCount;
}
