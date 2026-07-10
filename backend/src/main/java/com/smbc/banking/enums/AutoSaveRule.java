package com.smbc.banking.enums;

import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;

/**
 * Aturan auto-save pocket. Menentukan seberapa sering dana dipindahkan otomatis
 * dari Rekening Utama (MAIN) ke pocket oleh {@code AutoSaveService}.
 *
 * {@code label} = teks Indonesia yang tampil ke user; enum name dipakai di API/DB.
 * {@code NONE} = tanpa auto-save (default).
 */
public enum AutoSaveRule {
    NONE("Tanpa auto-save"),
    DAILY("harian"),
    WEEKLY("mingguan"),
    MONTHLY("bulanan");

    private final String label;

    AutoSaveRule(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    /** Apakah aturan ini menjadwalkan pemindahan dana? */
    public boolean isActive() {
        return this != NONE;
    }

    /**
     * Jadwal eksekusi berikutnya dihitung dari {@code from}. Dieksekusi pada awal
     * hari (zona {@code zone}) supaya deterministik lintas run scheduler — bukan
     * "now + interval" yang bisa menggeser jam eksekusi tiap siklus.
     *
     * @return waktu run berikutnya, atau {@code null} untuk {@link #NONE}.
     */
    public Instant nextRunFrom(Instant from, ZoneId zone) {
        if (this == NONE) return null;
        ZonedDateTime base = from.atZone(zone).toLocalDate().atStartOfDay(zone);
        return switch (this) {
            case DAILY -> base.plusDays(1).toInstant();
            case WEEKLY -> base.plusWeeks(1).toInstant();
            case MONTHLY -> base.plusMonths(1).toInstant();
            default -> null;
        };
    }
}
