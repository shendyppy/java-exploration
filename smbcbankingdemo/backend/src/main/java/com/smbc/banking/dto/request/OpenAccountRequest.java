package com.smbc.banking.dto.request;

import com.smbc.banking.enums.AccountType;
import jakarta.validation.constraints.NotNull;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OpenAccountRequest {

    @NotNull
    private AccountType accountType;

    private String currency;   // default "IDR" kalau null
}
