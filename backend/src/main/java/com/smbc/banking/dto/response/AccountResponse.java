package com.smbc.banking.dto.response;

import com.smbc.banking.entity.Account;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccountResponse {
    private Long id;
    private String accountNumber;
    private String accountType;
    private String status;
    private BigDecimal balance;
    private String currency;

    public static AccountResponse from(Account a) {
        return AccountResponse.builder()
                .id(a.getId())
                .accountNumber(a.getAccountNumber())
                .accountType(a.getAccountType().name())
                .status(a.getStatus().name())
                .balance(a.getBalance())
                .currency(a.getCurrency())
                .build();
    }
}
