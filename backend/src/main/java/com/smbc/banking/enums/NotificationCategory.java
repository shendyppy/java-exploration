package com.smbc.banking.enums;

/**
 * Jenis notifikasi. Dipersistensi sebagai string (@Enumerated(STRING)) dan dipakai
 * FE untuk memilih ikon + warna. Granular IN/OUT agar UX bisa membedakan arah dana.
 */
public enum NotificationCategory {
    TRANSFER_IN,
    TRANSFER_OUT,
    ACCOUNT,
    SECURITY,
    WELCOME
}
