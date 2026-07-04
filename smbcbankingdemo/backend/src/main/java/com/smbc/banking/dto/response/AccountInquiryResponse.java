package com.smbc.banking.dto.response;

import com.smbc.banking.entity.Account;
import lombok.*;

/**
 * Hasil "name checking" / inquiry rekening tujuan sebelum transfer.
 *
 * SENGAJA hanya membawa field aman: nama pemilik + status, TANPA saldo.
 * Ini beda dengan AccountResponse yang membocorkan balance — inquiry dipakai
 * untuk memverifikasi penerima, jadi tidak boleh mengekspos saldo orang lain.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccountInquiryResponse {
    private String accountNumber;
    private String accountHolderName;
    private String currency;
    private String status;

    public static AccountInquiryResponse from(Account a) {
        return AccountInquiryResponse.builder()
                .accountNumber(a.getAccountNumber())
                .accountHolderName(a.getUser().getFullName())
                .currency(a.getCurrency())
                .status(a.getStatus().name())
                .build();
    }
}
