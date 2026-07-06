package com.smbc.banking.enums;

/**
 * Status transaksi.
 * PENDING   = sedang diproses (mis. menunggu OTP)
 * SUCCESS   = berhasil
 * FAILED    = gagal (validasi / balance / dsb)
 * REVERSED  = di-rollback (compensation)
 */
public enum TransactionStatus {
    PENDING, SUCCESS, FAILED, REVERSED
}
