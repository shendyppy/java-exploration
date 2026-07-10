package com.smbc.banking.dto.response;

import com.smbc.banking.enums.Biller;
import lombok.*;

import java.math.BigDecimal;

/** Item katalog biller untuk halaman Bayar Tagihan. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BillerResponse {
    private String key;         // enum name, mis. "PLN"
    private String label;
    private String sub;
    private String idLabel;
    private BigDecimal sampleAmount;

    public static BillerResponse from(Biller b) {
        return BillerResponse.builder()
                .key(b.name()).label(b.getLabel()).sub(b.getSub())
                .idLabel(b.getIdLabel()).sampleAmount(b.getSampleAmount())
                .build();
    }
}
