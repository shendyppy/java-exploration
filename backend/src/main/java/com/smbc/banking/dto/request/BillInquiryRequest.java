package com.smbc.banking.dto.request;

import com.smbc.banking.enums.Biller;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

/** Body cek tagihan (inquiry). */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BillInquiryRequest {

    @NotNull
    private Biller biller;

    @NotBlank
    private String customerId;
}
