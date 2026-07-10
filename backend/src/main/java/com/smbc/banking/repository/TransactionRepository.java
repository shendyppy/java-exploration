package com.smbc.banking.repository;

import com.smbc.banking.dto.response.TransferRecipientResponse;
import com.smbc.banking.entity.Transaction;
import com.smbc.banking.enums.SpendingCategory;
import com.smbc.banking.enums.TransactionType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, Long> {

    Page<Transaction> findByAccountIdOrderByCreatedAtDesc(Long accountId, Pageable pageable);

    /** Mutasi terfilter per jenis (Masuk / Keluar). */
    Page<Transaction> findByAccountIdAndTypeOrderByCreatedAtDesc(Long accountId, TransactionType type, Pageable pageable);

    List<Transaction> findByReferenceId(String referenceId);

    /**
     * Mutasi terfilter satu pintu: jenis (opsional) + rentang waktu (opsional).
     * Dipakai halaman Mutasi (filter tab Masuk/Keluar + filter bulan).
     *
     * Pola "(:param is null or ...)" menghasilkan predikat no-op saat param null,
     * sehingga satu query melayani semua kombinasi filter (H2/MySQL/Postgres portabel).
     *
     * Batas atas {@code to} EKSKLUSIF (awal hari berikutnya) → transaksi tepat tengah
     * malam tidak terjebak di dua bulan sekaligus. Konsisten dgn monthlySummary.
     *
     * {@code category} opsional → dipakai drill-down Insights ("uang keluar ke mana"),
     * memakai pola no-op yang sama dengan filter lain.
     */
    @Query("select t from Transaction t " +
            "where t.account.id = :accountId " +
            "and (:type is null or t.type = :type) " +
            "and (:category is null or t.category = :category) " +
            "and (:from is null or t.createdAt >= :from) " +
            "and (:to is null or t.createdAt < :to) " +
            "order by t.createdAt desc")
    Page<Transaction> findFiltered(@Param("accountId") Long accountId,
                                   @Param("type") TransactionType type,
                                   @Param("category") SpendingCategory category,
                                   @Param("from") Instant from,
                                   @Param("to") Instant to,
                                   Pageable pageable);

    /**
     * Penerima transfer terbaru (distinct) untuk satu user — dipakai daftar
     * "Terakhir ditransfer" di halaman Transfer.
     *
     * Recipient = counterparty dari semua TRANSFER_OUT milik user. Karena transfer
     * di app ini antar-rekening internal, sebagian besar counterparty adalah akun
     * SMBC nyata (bisa di-resolve namanya). Yang tak ter-resolve (no rekening luar
     * di seed historis) diberi label "Rekening eksternal" lewat coalesce.
     *
     * left join eksplisit ke a.user (bukan implicit join) supaya baris tak ter-resolve
     * tidak hilang akibat quirk implicit-inner-join Hibernate 6.
     */
    @Query("select new com.smbc.banking.dto.response.TransferRecipientResponse(" +
            "t.counterpartyAccount, coalesce(au.fullName, 'Rekening eksternal'), max(t.createdAt)) " +
            "from Transaction t " +
            "left join Account a on a.accountNumber = t.counterpartyAccount " +
            "left join a.user au " +
            "where t.account.user.id = :userId and t.type = :type " +
            "group by t.counterpartyAccount, au.fullName " +
            "order by max(t.createdAt) desc")
    List<TransferRecipientResponse> findTransferRecipients(@Param("userId") Long userId,
                                                           @Param("type") TransactionType type);

    /**
     * Ambil transaksi dalam rentang waktu (dipakai untuk agregasi analitik:
     * arus pengeluaran & ringkasan bulanan). Agregasi dilakukan di service (Java)
     * agar portabel lintas DB — di production sebaiknya diganti query GROUP BY
     * di sisi database untuk volume besar.
     */
    List<Transaction> findByAccountIdAndCreatedAtBetween(Long accountId, Instant start, Instant end);

    /**
     * Total nominal transaksi sebuah rekening untuk satu jenis dalam rentang waktu.
     * Dipakai {@code CardLimitService} untuk menghitung pengeluaran hari ini
     * (TRANSFER_OUT) guna menegakkan limit transaksi harian kartu.
     *
     * coalesce(sum,0) supaya rekening yang belum bertransaksi menghasilkan 0,
     * bukan null — menghindari NPE di aritmetika BigDecimal.
     */
    @Query("select coalesce(sum(t.amount), 0) from Transaction t " +
            "where t.account.id = :accountId and t.type = :type " +
            "and t.createdAt >= :from and t.createdAt < :to")
    BigDecimal sumAmountByAccountAndTypeBetween(@Param("accountId") Long accountId,
                                                @Param("type") TransactionType type,
                                                @Param("from") Instant from,
                                                @Param("to") Instant to);
}
