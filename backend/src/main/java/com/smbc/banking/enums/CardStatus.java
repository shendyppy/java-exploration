package com.smbc.banking.enums;

/**
 * Status kartu. BLOCKED = diblokir sementara (mis. dilaporkan hilang);
 * transaksi ditolak selama status bukan ACTIVE.
 */
public enum CardStatus {
    ACTIVE,
    BLOCKED
}
