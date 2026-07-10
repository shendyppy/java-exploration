package com.smbc.banking.service;

import com.smbc.banking.dto.request.OpenDepositRequest;
import com.smbc.banking.dto.response.DepositResponse;
import com.smbc.banking.entity.Account;
import com.smbc.banking.entity.Deposit;
import com.smbc.banking.entity.Transaction;
import com.smbc.banking.entity.User;
import com.smbc.banking.enums.AccountCategory;
import com.smbc.banking.enums.DepositStatus;
import com.smbc.banking.enums.NotificationCategory;
import com.smbc.banking.enums.SpendingCategory;
import com.smbc.banking.enums.TransactionStatus;
import com.smbc.banking.enums.TransactionType;
import com.smbc.banking.exception.BusinessException;
import com.smbc.banking.exception.InsufficientBalanceException;
import com.smbc.banking.exception.ResourceNotFoundException;
import com.smbc.banking.repository.AccountRepository;
import com.smbc.banking.repository.DepositRepository;
import com.smbc.banking.repository.TransactionRepository;
import com.smbc.banking.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Deposito berjangka. Buka deposito = debit pokok dari Rekening Utama + catat ledger
 * (pola sama {@code TransferService}) + buat baris Deposit. Bunga dikunci di awal.
 */
@Service
@RequiredArgsConstructor
public class DepositService {

    private final DepositRepository depositRepository;
    private final AccountRepository accountRepository;
    private final UserRepository userRepository;
    private final TransactionRepository transactionRepository;
    private final NotificationService notificationService;

    private static final ZoneId ZONE = ZoneId.of("Asia/Jakarta");

    /** Suku bunga p.a. per tenor (bulan). Dipublikasikan di awal ("bunga dikunci"). */
    private static final Map<Integer, BigDecimal> RATES = new LinkedHashMap<>() {{
        put(3, new BigDecimal("4.00"));
        put(6, new BigDecimal("4.50"));
        put(12, new BigDecimal("5.25"));
    }};

    public Map<Integer, BigDecimal> rates() {
        return RATES;
    }

    @Transactional(readOnly = true)
    public List<DepositResponse> listMine(String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        return depositRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(DepositResponse::from).toList();
    }

    @Transactional(rollbackFor = Exception.class)
    public DepositResponse openDeposit(String userEmail, OpenDepositRequest req) {
        BigDecimal rate = RATES.get(req.getTenorMonths());
        if (rate == null) {
            throw new BusinessException("Tenor tidak valid (pilih 3, 6, atau 12 bulan)", HttpStatus.BAD_REQUEST);
        }
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        Account main = accountRepository.findFirstByUserIdAndCategory(user.getId(), AccountCategory.MAIN)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening utama tidak ditemukan"));

        // Lock + debit pokok dari rekening utama.
        Account locked = accountRepository.findByAccountNumberForUpdate(main.getAccountNumber())
                .orElseThrow(() -> new ResourceNotFoundException("Rekening utama tidak ditemukan"));
        BigDecimal principal = req.getAmount();
        if (!locked.canDebit(principal)) {
            throw new InsufficientBalanceException("Saldo utama tidak mencukupi untuk deposito ini");
        }
        locked.debit(principal);

        // Bunga sederhana pro-rata (sebelum pajak): P × rate% × (tenor/12).
        BigDecimal interest = principal.multiply(rate).divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(req.getTenorMonths())).divide(BigDecimal.valueOf(12), 4, RoundingMode.HALF_UP);
        BigDecimal totalPayout = principal.add(interest);
        Instant start = Instant.now();
        Instant maturity = start.atZone(ZONE).plusMonths(req.getTenorMonths()).toInstant();

        String ref = UUID.randomUUID().toString();
        transactionRepository.save(Transaction.builder()
                .referenceId(ref).account(locked).type(TransactionType.TRANSFER_OUT)
                .status(TransactionStatus.SUCCESS).amount(principal).balanceAfter(locked.getBalance())
                .counterpartyAccount(locked.getAccountNumber())
                .description("Buka Deposito " + req.getTenorMonths() + " bulan")
                .category(SpendingCategory.SAVINGS).build());

        Deposit deposit = depositRepository.save(Deposit.builder()
                .user(user).sourceAccount(locked.getAccountNumber())
                .principal(principal).tenorMonths(req.getTenorMonths()).ratePercent(rate)
                .interest(interest).totalPayout(totalPayout)
                .startAt(start).maturityAt(maturity).status(DepositStatus.ACTIVE).build());

        try {
            notificationService.notify(user.getId(), NotificationCategory.ACCOUNT,
                    "Deposito dibuka",
                    "Rp " + principal.setScale(0, RoundingMode.HALF_UP).toPlainString()
                            + " · " + req.getTenorMonths() + " bulan · " + rate.toPlainString() + "% p.a.",
                    String.valueOf(deposit.getId()));
        } catch (Exception ignored) { /* best-effort */ }

        return DepositResponse.from(deposit);
    }
}
