package com.smbc.banking.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.*;

/** Body ubah status kartu: blocked=true (bekukan) / false (aktifkan). */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CardStatusRequest {

    @NotNull
    private Boolean blocked;
}
