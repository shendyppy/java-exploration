package com.smbc.banking.repository;

import com.smbc.banking.entity.Account;
import com.smbc.banking.enums.AccountCategory;
import com.smbc.banking.enums.AutoSaveRule;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface AccountRepository extends JpaRepository<Account, Long> {

    Optional<Account> findByAccountNumber(String accountNumber);

    List<Account> findByUserId(Long userId);

    /** Menegakkan invariant "maksimal 1 rekening utama (MAIN) per user". */
    boolean existsByUserIdAndCategory(Long userId, AccountCategory category);

    /** Rekening utama (MAIN) milik user — sumber/tujuan top-up & tarik pocket, buka deposito, bayar tagihan. */
    Optional<Account> findFirstByUserIdAndCategory(Long userId, AccountCategory category);

    /**
     * Pocket yang jatuh tempo auto-save: kategori POCKET, aturan aktif (≠ NONE),
     * dan jadwal berikutnya sudah lewat. Dipakai {@code AutoSaveService}.
     */
    List<Account> findByCategoryAndAutoSaveRuleNotAndAutoSaveNextRunAtLessThanEqual(
            AccountCategory category, AutoSaveRule excluded, Instant cutoff);

    /**
     * PESSIMISTIC_WRITE lock (SELECT ... FOR UPDATE) untuk mencegah dua transfer
     * bersamaan membaca saldo lama & keduanya sukses (double-spend).
     *
     * Alternatif: OPTIMISTIC (dengan @Version di BaseEntity). Trade-off:
     *   - Pessimistic: aman, tapi bisa deadlock kalau lock order tidak konsisten.
     *   - Optimistic : throughput lebih baik, tapi harus retry saat konflik.
     *
     * Untuk transfer, kami pakai pessimistic + selalu lock nomor rekening
     * yang lebih kecil dulu (ordering) → mencegah deadlock.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM Account a WHERE a.accountNumber = :accountNumber")
    Optional<Account> findByAccountNumberForUpdate(@Param("accountNumber") String accountNumber);
}
