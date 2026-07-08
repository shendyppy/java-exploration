package com.smbc.banking.enums;

/**
 * Pembeda rekening utama vs pocket (sub-rekening / tabungan tujuan).
 *
 * MAIN   = rekening inti. Maksimal 1 per user, dibuat otomatis saat register.
 * POCKET = envelope/tabungan tujuan (mis. "Liburan", "Darurat"). Bebas jumlahnya,
 *          wajib punya nama. Pocket tetap sebuah Account sehingga reuse semua
 *          infra transfer/mutasi/spending.
 */
public enum AccountCategory {
    MAIN, POCKET
}
