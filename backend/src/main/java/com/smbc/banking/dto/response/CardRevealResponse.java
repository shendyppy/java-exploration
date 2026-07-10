package com.smbc.banking.dto.response;

import lombok.*;

/**
 * Nomor kartu penuh + CVV, hanya dikirim saat user secara eksplisit menekan
 * "Lihat nomor". Nilai ini DI-GENERATE saat diminta (deterministik dari data kartu),
 * TIDAK disimpan di database — menjaga prinsip PCI (PAN utuh tidak persist).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CardRevealResponse {
    private String number; // "5312 8842 1930 4821"
    private String cvv;    // "482"
}
