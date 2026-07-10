package com.smbc.banking.service;

import com.smbc.banking.entity.Account;
import com.smbc.banking.enums.AccountCategory;
import com.smbc.banking.enums.AutoSaveRule;
import com.smbc.banking.repository.AccountRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/**
 * Penjadwal auto-save pocket. Secara berkala mencari pocket yang jatuh tempo
 * (aturan aktif + jadwal berikutnya sudah lewat) lalu memindahkan dana
 * Rekening Utama → pocket lewat {@link AccountService#runAutoSave(Long)}.
 *
 * KENAPA scan-lalu-delegasi, bukan satu transaksi besar?
 * Tiap pocket diproses di transaksi terpisah ({@code REQUIRES_NEW} di
 * {@code runAutoSave}) supaya kegagalan/insufficient-balance satu pocket tidak
 * membatalkan pemrosesan pocket lain. Loop di sini sengaja read-only + tanpa
 * transaksi pembungkus.
 *
 * Interval dapat dikonfigurasi via {@code nabunk.autosave.interval-ms}
 * (default 1 jam) sehingga bisa diperkecil saat demo/verifikasi.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class AutoSaveService {

    private final AccountRepository accountRepository;
    private final AccountService accountService;

    @Scheduled(
            fixedDelayString = "${nabunk.autosave.interval-ms:3600000}",
            initialDelayString = "${nabunk.autosave.initial-delay-ms:20000}")
    @Transactional(readOnly = true)
    public void runDueAutoSaves() {
        List<Account> due = accountRepository
                .findByCategoryAndAutoSaveRuleNotAndAutoSaveNextRunAtLessThanEqual(
                        AccountCategory.POCKET, AutoSaveRule.NONE, Instant.now());
        if (due.isEmpty()) return;

        log.info("Auto-save: {} pocket jatuh tempo", due.size());
        for (Account pocket : due) {
            try {
                accountService.runAutoSave(pocket.getId());
            } catch (Exception e) {
                // Jangan hentikan siklus karena satu pocket bermasalah.
                log.warn("Auto-save gagal untuk pocket {}: {}", pocket.getAccountNumber(), e.getMessage());
            }
        }
    }
}
