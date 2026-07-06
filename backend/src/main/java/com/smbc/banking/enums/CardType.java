package com.smbc.banking.enums;

/**
 * Jenis kartu. DEBIT terhubung langsung ke saldo rekening;
 * CREDIT (belum dipakai di demo) akan punya limit tersendiri.
 */
public enum CardType {
    DEBIT,
    CREDIT
}
