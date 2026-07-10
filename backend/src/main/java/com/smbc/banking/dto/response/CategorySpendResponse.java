package com.smbc.banking.dto.response;

import lombok.*;

import java.math.BigDecimal;

/**
 * Total pengeluaran (TRANSFER_OUT) satu kategori dalam satu bulan — dipakai
 * breakdown "Pengeluaran per kategori" di halaman Insights.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CategorySpendResponse {
    private String category;   // enum name, mis. "BILLS"
    private String label;      // label Indonesia
    private BigDecimal total;
}
