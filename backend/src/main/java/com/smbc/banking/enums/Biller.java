package com.smbc.banking.enums;

import java.math.BigDecimal;

/**
 * Katalog biller (produk tagihan). Nominal contoh (sampleAmount) dipakai saat inquiry
 * — di dunia nyata ini datang dari sistem biller/switching; di sini konstanta demo.
 */
public enum Biller {
    PLN("Listrik PLN", "Tagihan & token", "ID Pelanggan", "455000"),
    PULSA("Pulsa & Data", "Semua operator", "Nomor HP", "100000"),
    BPJS("BPJS Kesehatan", "Iuran bulanan", "No. Kartu BPJS", "150000"),
    INTERNET("Internet & TV", "IndiHome, First, dll", "Nomor Pelanggan", "389000"),
    PDAM("Air PDAM", "Semua wilayah", "No. Pelanggan PDAM", "128000"),
    EDUCATION("Pendidikan", "SPP & kursus", "Nomor Tagihan", "750000");

    private final String label;
    private final String sub;
    private final String idLabel;
    private final BigDecimal sampleAmount;

    Biller(String label, String sub, String idLabel, String sampleAmount) {
        this.label = label;
        this.sub = sub;
        this.idLabel = idLabel;
        this.sampleAmount = new BigDecimal(sampleAmount);
    }

    public String getLabel() { return label; }
    public String getSub() { return sub; }
    public String getIdLabel() { return idLabel; }
    public BigDecimal getSampleAmount() { return sampleAmount; }
}
