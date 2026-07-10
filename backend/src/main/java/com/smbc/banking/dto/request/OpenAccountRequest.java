package com.smbc.banking.dto.request;

import com.smbc.banking.enums.AccountCategory;
import com.smbc.banking.enums.AccountType;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OpenAccountRequest {

    /** Null → dianggap SAVINGS. Pocket selalu SAVINGS (tabungan tujuan). */
    private AccountType accountType;

    private String currency;            // default "IDR" kalau null

    /** Null → MAIN. POCKET wajib punya {@link #name} (divalidasi di service). */
    private AccountCategory category;

    /** Nama pocket. Hanya wajib saat category = POCKET. */
    private String name;

    /** Target nabung pocket (opsional). */
    private BigDecimal targetAmount;
}
