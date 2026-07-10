package com.smbc.banking.dto.response;

import com.smbc.banking.entity.Deposit;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DepositResponse {
    private Long id;
    private BigDecimal principal;
    private int tenorMonths;
    private BigDecimal ratePercent;
    private BigDecimal interest;
    private BigDecimal totalPayout;
    private Instant startAt;
    private Instant maturityAt;
    private String status;

    public static DepositResponse from(Deposit d) {
        return DepositResponse.builder()
                .id(d.getId())
                .principal(d.getPrincipal())
                .tenorMonths(d.getTenorMonths())
                .ratePercent(d.getRatePercent())
                .interest(d.getInterest())
                .totalPayout(d.getTotalPayout())
                .startAt(d.getStartAt())
                .maturityAt(d.getMaturityAt())
                .status(d.getStatus().name())
                .build();
    }
}
