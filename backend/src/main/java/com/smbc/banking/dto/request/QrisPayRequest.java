package com.smbc.banking.dto.request;

import com.smbc.banking.enums.SpendingCategory;
import jakarta.validation.constraints.NotBlank;
import lombok.*;

import java.math.BigDecimal;

/**
 * Request bayar QRIS. `payload` = isi QR yang di-scan (format Nabunk:
 * "nabunk://pay?m=&lt;noRekMerchant&gt;&a=&lt;nominal opsional&gt;").
 *
 * - QR DINAMIS: nominal sudah tertanam di payload (a=...), field `amount` diabaikan.
 * - QR STATIS: nominal tidak ada di payload → pembayar mengisi `amount`.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QrisPayRequest {

    @NotBlank
    private String fromAccountNumber;

    @NotBlank
    private String payload;

    /** Nominal untuk QR statis (diabaikan bila payload sudah punya nominal). */
    private BigDecimal amount;

    /** Kategori pengeluaran untuk analitik; default SHOPPING bila null. */
    private SpendingCategory category;

    /** Idempotency-key dari client agar retry tidak double-charge. */
    private String idempotencyKey;
}
