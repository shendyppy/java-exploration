package com.smbc.banking.enums;

/**
 * Status rekening.
 * ACTIVE  = bisa transaksi
 * FROZEN  = dibekukan (misalnya kecurigaan fraud)
 * CLOSED  = ditutup nasabah
 */
public enum AccountStatus {
    ACTIVE, FROZEN, CLOSED
}
