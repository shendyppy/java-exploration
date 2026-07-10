package com.smbc.banking.enums;

/**
 * Kategori pengeluaran untuk analitik (halaman Insights).
 * Disematkan pada baris ledger TRANSFER_OUT sehingga breakdown "uang keluar ke mana"
 * bisa dihitung. Baris TRANSFER_IN (pemasukan) tidak berkategori (null).
 *
 * {@code label} = teks Indonesia yang tampil ke user; enum name dipakai di API/DB.
 */
public enum SpendingCategory {
    FOOD("Makanan & Minuman"),
    SHOPPING("Belanja"),
    TRANSPORT("Transportasi"),
    BILLS("Tagihan"),
    ENTERTAINMENT("Hiburan"),
    TRANSFER("Transfer"),
    SAVINGS("Nabung & Deposito"),
    OTHERS("Lainnya");

    private final String label;

    SpendingCategory(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
