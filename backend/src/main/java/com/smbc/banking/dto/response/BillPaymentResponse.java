package com.smbc.banking.dto.response;

import com.smbc.banking.entity.BillPayment;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;

/** Riwayat pembayaran tagihan. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BillPaymentResponse {
    private Long id;
    private String biller;
    private String billerLabel;
    private String customerId;
    private BigDecimal amount;
    private String period;
    private Instant createdAt;

    public static BillPaymentResponse from(BillPayment b) {
        return BillPaymentResponse.builder()
                .id(b.getId())
                .biller(b.getBiller().name())
                .billerLabel(b.getBiller().getLabel())
                .customerId(b.getCustomerId())
                .amount(b.getAmount())
                .period(b.getPeriod())
                .createdAt(b.getCreatedAt())
                .build();
    }
}
