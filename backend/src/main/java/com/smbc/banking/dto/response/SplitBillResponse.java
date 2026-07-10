package com.smbc.banking.dto.response;

import com.smbc.banking.entity.SplitBill;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SplitBillResponse {
    private Long id;
    private String name;
    private BigDecimal totalAmount;
    private int participantCount;
    private BigDecimal perPerson;
    private int paidCount;
    private boolean settled;
    private Instant createdAt;

    public static SplitBillResponse from(SplitBill s) {
        return SplitBillResponse.builder()
                .id(s.getId())
                .name(s.getName())
                .totalAmount(s.getTotalAmount())
                .participantCount(s.getParticipantCount())
                .perPerson(s.getPerPerson())
                .paidCount(s.getPaidCount())
                .settled(s.getPaidCount() >= s.getParticipantCount())
                .createdAt(s.getCreatedAt())
                .build();
    }
}
