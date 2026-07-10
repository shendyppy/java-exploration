package com.smbc.banking.dto.response;

import com.smbc.banking.entity.Transaction;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TransactionResponse {
    private Long id;
    private String referenceId;
    private String type;
    private String status;
    private BigDecimal amount;
    private BigDecimal balanceAfter;
    private String counterpartyAccount;
    private String description;
    private String category;        // enum name (mis. "BILLS") atau null
    private String categoryLabel;   // label Indonesia atau null
    private Instant createdAt;

    public static TransactionResponse from(Transaction t) {
        return TransactionResponse.builder()
                .id(t.getId())
                .referenceId(t.getReferenceId())
                .type(t.getType().name())
                .status(t.getStatus().name())
                .amount(t.getAmount())
                .balanceAfter(t.getBalanceAfter())
                .counterpartyAccount(t.getCounterpartyAccount())
                .description(t.getDescription())
                .category(t.getCategory() != null ? t.getCategory().name() : null)
                .categoryLabel(t.getCategory() != null ? t.getCategory().getLabel() : null)
                .createdAt(t.getCreatedAt())
                .build();
    }
}
