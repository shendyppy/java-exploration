package com.smbc.banking.dto.response;

import lombok.*;

import java.time.Instant;

/**
 * Penerima transfer terbaru untuk satu user — dipakai daftar "Terakhir ditransfer"
 * di halaman Transfer agar user tak perlu ketik ulang no rekening.
 *
 * Konstruktor all-args (urutan field) dipakai oleh JPQL constructor-expression di
 * TransactionRepository.findTransferRecipients.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TransferRecipientResponse {
    private String accountNumber;
    private String accountHolderName;
    private Instant lastTransferAt;
}
