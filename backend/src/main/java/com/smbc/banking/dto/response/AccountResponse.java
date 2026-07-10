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
    private String name;        // nama pocket (null untuk MAIN)
    private String category;    // MAIN | POCKET
    private BigDecimal targetAmount; // target nabung pocket (null bila tak ada)
    private String iconKey;          // ikon pocket pilihan user (null → derivasi di FE)
    private String autoSaveRule;     // NONE | DAILY | WEEKLY | MONTHLY
    private String autoSaveRuleLabel; // teks tampilan, mis. "Auto-save mingguan Rp 500 rb"
    private BigDecimal autoSaveAmount; // nominal auto-save (null bila NONE)

    public static AccountResponse from(Account a) {
        return AccountResponse.builder()
                .id(a.getId())
                .accountNumber(a.getAccountNumber())
                .accountType(a.getAccountType().name())
                .status(a.getStatus().name())
                .balance(a.getBalance())
                .currency(a.getCurrency())
                .name(a.getName())
                .category(a.getCategory().name())
                .targetAmount(a.getTargetAmount())
                .iconKey(a.getIconKey())
                .autoSaveRule(a.getAutoSaveRule().name())
                .autoSaveRuleLabel(autoSaveLabel(a))
                .autoSaveAmount(a.getAutoSaveAmount())
                .build();
    }

    /** "Auto-save mingguan Rp 500 rb" / "Tanpa auto-save". */
    private static String autoSaveLabel(Account a) {
        if (a.getAutoSaveRule() == null || !a.getAutoSaveRule().isActive() || a.getAutoSaveAmount() == null) {
            return "Tanpa auto-save";
        }
        return "Auto-save " + a.getAutoSaveRule().getLabel() + " " + compactIdr(a.getAutoSaveAmount());
    }

    /** Format ringkas rupiah utk label ("Rp 500 rb", "Rp 1,5 jt"). */
    private static String compactIdr(BigDecimal amount) {
        double n = amount.doubleValue();
        if (n >= 1_000_000) {
            String v = trimZero(n / 1_000_000);
            return "Rp " + v + " jt";
        }
        return "Rp " + trimZero(n / 1_000) + " rb";
    }

    private static String trimZero(double v) {
        return (v == Math.floor(v))
                ? String.valueOf((long) v)
                : String.valueOf(Math.round(v * 10) / 10.0).replace('.', ',');
    }
}
