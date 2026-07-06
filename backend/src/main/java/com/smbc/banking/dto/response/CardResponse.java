package com.smbc.banking.dto.response;

import com.smbc.banking.entity.Card;
import lombok.*;

/**
 * Representasi kartu yang aman untuk dikirim ke klien.
 *
 * {@code maskedNumber} sudah termasuk masking bagian tengah — PAN utuh tidak
 * pernah meninggalkan server. {@code expiry} diformat "MM/YY".
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CardResponse {
    private Long id;
    private String maskedNumber;   // "5312 •••• •••• 4821"
    private String network;        // "VISA"
    private String cardType;       // "DEBIT"
    private String productName;    // "SMBC Platinum"
    private String holderName;     // "ANDI WIJAYA"
    private String expiry;         // "09/29"
    private String status;         // "ACTIVE"
    private String accountNumber;  // rekening yang tertaut

    public static CardResponse from(Card c) {
        String masked = c.getBinPrefix() + " •••• •••• " + c.getLast4();
        String expiry = String.format("%02d/%02d", c.getExpiryMonth(), c.getExpiryYear() % 100);
        return CardResponse.builder()
                .id(c.getId())
                .maskedNumber(masked)
                .network(c.getNetwork())
                .cardType(c.getCardType().name())
                .productName(c.getProductName())
                .holderName(c.getAccount().getUser().getFullName().toUpperCase())
                .expiry(expiry)
                .status(c.getStatus().name())
                .accountNumber(c.getAccount().getAccountNumber())
                .build();
    }
}
