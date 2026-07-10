package com.smbc.banking.dto.response;

import lombok.*;

import java.math.BigDecimal;

/** Hasil cek tagihan (inquiry) sebelum bayar. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BillInquiryResponse {
    private String biller;
    private String billerLabel;
    private String customerId;
    private String customerName;
    private String period;
    private BigDecimal amount;
}
