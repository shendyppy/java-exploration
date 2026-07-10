package com.smbc.banking.dto.request;

import com.smbc.banking.enums.SpendingCategory;
import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TransferRequest {

    @NotBlank
    private String fromAccountNumber;

    @NotBlank
    private String toAccountNumber;

    @NotNull
    @DecimalMin(value = "1.00", message = "Nominal minimal 1")
    @Digits(integer = 15, fraction = 4)
    private BigDecimal amount;

    @Size(max = 255)
    private String description;

    /**
     * Idempotency key: client generate UUID.
     * Kalau request diulang (network flaky), server tidak double-process.
     */
    @NotBlank
    private String idempotencyKey;

    /**
     * OTP dari SMS (Twilio). Kosong untuk step-1 (server generate + kirim OTP).
     */
    private String otp;

    /**
     * Kategori pengeluaran (opsional) — disematkan ke baris TRANSFER_OUT untuk analitik
     * Insights. Null → default TRANSFER di service.
     */
    private SpendingCategory category;
}
