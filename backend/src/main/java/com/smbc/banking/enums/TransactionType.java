package com.smbc.banking.enums;

/**
 * Jenis transaksi.
 * DEPOSIT   = setor tunai (saldo bertambah)
 * WITHDRAWAL= tarik tunai (saldo berkurang)
 * TRANSFER_OUT = kirim ke rekening lain
 * TRANSFER_IN  = terima dari rekening lain
 * FEE       = biaya admin
 */
public enum TransactionType {
    DEPOSIT, WITHDRAWAL, TRANSFER_OUT, TRANSFER_IN, FEE
}
