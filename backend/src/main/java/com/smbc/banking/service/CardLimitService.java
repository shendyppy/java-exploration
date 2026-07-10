package com.smbc.banking.service;

import com.smbc.banking.entity.Account;
import com.smbc.banking.entity.Card;
import com.smbc.banking.enums.TransactionType;
import com.smbc.banking.exception.BusinessException;
import com.smbc.banking.repository.CardRepository;
import com.smbc.banking.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Optional;

/**
 * Penegak limit transaksi harian kartu.
 *
 * SATU PINTU: semua jalur uang-keluar (TransferService, BillService,
 * AccountService.movePocket) memanggil {@link #enforce} tepat sebelum debit.
 * Konsisten = tidak ada jalur yang lolos saat limit dipasang.
 *
 * Cakupan (sesuai keputusan produk): SEMUA {@code TRANSFER_OUT} di rekening
 * tertaut kartu, termasuk transfer ke rekening/pocket sendiri. Rekening tanpa
 * kartu (mis. pocket) → tidak ada limit → otomatis lolos.
 *
 * "Hari ini" dihitung di zona Asia/Jakarta (konsisten dgn BillService) supaya
 * batas harian bergulir tengah malam WIB, bukan UTC.
 */
@Service
@RequiredArgsConstructor
public class CardLimitService {

    private final CardRepository cardRepository;
    private final TransactionRepository transactionRepository;

    static final ZoneId ZONE = ZoneId.of("Asia/Jakarta");

    /**
     * Total pengeluaran (TRANSFER_OUT) rekening hari ini (zone Jakarta).
     * read-only; aman dipanggil dalam transaksi writer pemanggil.
     */
    @Transactional(readOnly = true)
    public BigDecimal dailySpent(Account account) {
        LocalDate today = LocalDate.now(ZONE);
        Instant from = today.atStartOfDay(ZONE).toInstant();
        Instant to = today.plusDays(1).atStartOfDay(ZONE).toInstant();
        BigDecimal sum = transactionRepository.sumAmountByAccountAndTypeBetween(
                account.getId(), TransactionType.TRANSFER_OUT, from, to);
        return sum != null ? sum : BigDecimal.ZERO;
    }

    /**
     * Lempar BusinessException bila {@code amount} + pengeluaran hari ini
     * melebihi limit kartu rekening ini. Bila rekening tak punya kartu / limit
     * null → no-op (urusan pocket & rekening tak terbatas).
     */
    public void enforce(Account source, BigDecimal amount) {
        Optional<Card> card = cardRepository.findByAccount_Id(source.getId());
        if (card.isEmpty()) return;

        BigDecimal limit = card.get().getDailyLimit();
        if (limit == null || limit.signum() <= 0) return;

        BigDecimal used = dailySpent(source).add(amount);
        if (used.compareTo(limit) > 0) {
            throw new BusinessException(
                    "Melebihi limit transaksi harian kartu. Limit Rp "
                            + limit.toBigInteger().toString()
                            + ", terpakai Rp " + used.subtract(amount).toBigInteger().toString()
                            + " hari ini.",
                    HttpStatus.UNPROCESSABLE_ENTITY);
        }
    }
}
