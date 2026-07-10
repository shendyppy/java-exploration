package com.smbc.banking.service;

import com.smbc.banking.dto.request.OpenAccountRequest;
import com.smbc.banking.dto.response.AccountInquiryResponse;
import com.smbc.banking.dto.response.AccountResponse;
import com.smbc.banking.dto.response.CategorySpendResponse;
import com.smbc.banking.dto.response.MonthlySummaryResponse;
import com.smbc.banking.dto.response.SpendingPointResponse;
import com.smbc.banking.dto.response.TransactionResponse;
import com.smbc.banking.dto.response.TransferRecipientResponse;
import com.smbc.banking.entity.Account;
import com.smbc.banking.entity.Transaction;
import com.smbc.banking.entity.User;
import com.smbc.banking.enums.AccountCategory;
import com.smbc.banking.enums.AccountStatus;
import com.smbc.banking.enums.AccountType;
import com.smbc.banking.enums.AutoSaveRule;
import com.smbc.banking.enums.NotificationCategory;
import com.smbc.banking.enums.SpendingCategory;
import com.smbc.banking.enums.TransactionStatus;
import com.smbc.banking.enums.TransactionType;
import com.smbc.banking.exception.BusinessException;
import com.smbc.banking.exception.InsufficientBalanceException;
import com.smbc.banking.exception.ResourceNotFoundException;
import com.smbc.banking.repository.AccountRepository;
import com.smbc.banking.repository.TransactionRepository;
import com.smbc.banking.repository.UserRepository;
import com.smbc.banking.util.AccountNumberGenerator;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AccountService {

    private final AccountRepository accountRepository;
    private final UserRepository userRepository;
    private final TransactionRepository transactionRepository;
    private final AccountNumberGenerator accountNumberGenerator;
    private final NotificationService notificationService;
    private final CardLimitService cardLimitService;

    @Transactional
    public AccountResponse openAccount(String userEmail, OpenAccountRequest req) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));

        AccountCategory category = req.getCategory() != null ? req.getCategory() : AccountCategory.MAIN;

        // MAIN dibatasi tepat 1 per user: rekening utama dibuat sekali (saat register),
        // jadi upaya membuat MAIN kedua = konflik (409), bukan error server.
        if (category == AccountCategory.MAIN
                && accountRepository.existsByUserIdAndCategory(user.getId(), AccountCategory.MAIN)) {
            throw new BusinessException("Rekening utama sudah ada", HttpStatus.CONFLICT);
        }

        // Pocket wajib bernama; accountType-nya selalu SAVINGS (tabungan tujuan).
        String name = req.getName();
        if (category == AccountCategory.POCKET && (name == null || name.isBlank())) {
            throw new BusinessException("Nama pocket wajib diisi", HttpStatus.BAD_REQUEST);
        }

        // Auto-save hanya berlaku utk pocket. Bila aktif, nominal wajib > 0 dan
        // jadwal eksekusi pertama di-set ke interval berikutnya.
        AutoSaveRule rule = (category == AccountCategory.POCKET && req.getAutoSaveRule() != null)
                ? req.getAutoSaveRule() : AutoSaveRule.NONE;
        BigDecimal autoSaveAmount = null;
        Instant autoSaveNextRun = null;
        if (rule.isActive()) {
            if (req.getAutoSaveAmount() == null || req.getAutoSaveAmount().signum() <= 0) {
                throw new BusinessException("Nominal auto-save wajib diisi", HttpStatus.BAD_REQUEST);
            }
            autoSaveAmount = req.getAutoSaveAmount();
            autoSaveNextRun = rule.nextRunFrom(Instant.now(), ZONE);
        }

        Account account = Account.builder()
                .accountNumber(accountNumberGenerator.generate())
                .user(user)
                .accountType(category == AccountCategory.POCKET
                        ? AccountType.SAVINGS
                        : (req.getAccountType() != null ? req.getAccountType() : AccountType.SAVINGS))
                .status(AccountStatus.ACTIVE)
                .balance(BigDecimal.ZERO)
                .currency(req.getCurrency() != null ? req.getCurrency() : "IDR")
                .category(category)
                .name(category == AccountCategory.POCKET ? name.trim() : null)
                .targetAmount(category == AccountCategory.POCKET ? req.getTargetAmount() : null)
                .iconKey(category == AccountCategory.POCKET ? blankToNull(req.getIconKey()) : null)
                .autoSaveRule(rule)
                .autoSaveAmount(autoSaveAmount)
                .autoSaveNextRunAt(autoSaveNextRun)
                .build();

        Account saved = accountRepository.save(account);
        if (category == AccountCategory.POCKET) {
            notificationService.notify(user.getId(), NotificationCategory.ACCOUNT,
                    "Pocket baru dibuat",
                    name.trim() + " · " + saved.getAccountNumber(),
                    saved.getAccountNumber());
        } else {
            notificationService.notify(user.getId(), NotificationCategory.ACCOUNT,
                    "Rekening baru dibuka",
                    typeLabel(saved.getAccountType()) + " · " + saved.getAccountNumber(),
                    saved.getAccountNumber());
        }
        return AccountResponse.from(saved);
    }

    private static String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }

    private static String typeLabel(AccountType t) {
        return switch (t) {
            case SAVINGS -> "Tabungan";
            case CHECKING -> "Giro";
            case TIME_DEPOSIT -> "Deposito";
        };
    }

    @Transactional(readOnly = true)
    public List<AccountResponse> listMyAccounts(String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        return accountRepository.findByUserId(user.getId()).stream()
                .map(AccountResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public AccountResponse getByNumber(String accountNumber) {
        Account acc = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tidak ditemukan"));
        return AccountResponse.from(acc);
    }

    /**
     * Inquiry rekening tujuan (name checking). Hanya balikin data aman (nama, status),
     * tanpa saldo. Dipakai FE sebelum transfer untuk verifikasi penerima.
     */
    @Transactional(readOnly = true)
    public AccountInquiryResponse inquire(String accountNumber) {
        Account acc = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tujuan tidak ditemukan"));
        return AccountInquiryResponse.from(acc);
    }

    /**
     * Mutasi rekening, terfilter jenis (Masuk/Keluar) dan/atau rentang tanggal.
     *
     * @param type "IN"/"OUT" (case-insensitive) atau null/kosong = semua
     * @param from tanggal awal INKLUSIF (awal hari, zona Asia/Jakarta); null = tanpa batas bawah
     * @param to   tanggal akhir INKLUSIF → diubah jadi batas atas EKSKLUSIF (awal hari berikutnya)
     *             supaya transaksi tepat tengah malam tidak nyangkut di dua periode.
     */
    @Transactional(readOnly = true)
    public Page<TransactionResponse> listTransactions(String accountNumber, int page, int size, String type,
                                                      SpendingCategory category, LocalDate from, LocalDate to) {
        Account acc = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tidak ditemukan"));
        PageRequest pageable = PageRequest.of(page, size);

        TransactionType filter = parseType(type);
        Instant fromInstant = (from != null) ? from.atStartOfDay(ZONE).toInstant() : null;
        Instant toExclusive = (to != null) ? to.plusDays(1).atStartOfDay(ZONE).toInstant() : null;

        Page<Transaction> result = transactionRepository.findFiltered(acc.getId(), filter, category, fromInstant, toExclusive, pageable);
        return result.map(TransactionResponse::from);
    }

    /**
     * Penerima transfer terbaru (maks 8) untuk user — daftar "Terakhir ditransfer"
     * di halaman Transfer. Distinct per no rekening lawan, urut transaksi terakhir.
     */
    @Transactional(readOnly = true)
    public List<TransferRecipientResponse> recentRecipients(String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        List<TransferRecipientResponse> all = transactionRepository
                .findTransferRecipients(user.getId(), TransactionType.TRANSFER_OUT);
        return all.size() > 8 ? all.subList(0, 8) : all;
    }

    // Zona waktu untuk membucketkan transaksi ke "bulan" yang dilihat nasabah.
    private static final ZoneId ZONE = ZoneId.of("Asia/Jakarta");
    private static final String[] MONTH_ID = {
            "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
    };

    /**
     * Arus pengeluaran (TRANSFER_OUT) per bulan untuk {@code months} bulan terakhir,
     * termasuk bulan berjalan. Bulan tanpa transaksi tetap dikembalikan (total 0)
     * supaya grafik punya sumbu-X yang konsisten.
     */
    @Transactional(readOnly = true)
    public List<SpendingPointResponse> monthlySpending(String accountNumber, int months) {
        int span = Math.max(1, Math.min(months, 24)); // guard
        Account acc = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tidak ditemukan"));

        YearMonth current = YearMonth.now(ZONE);
        YearMonth start = current.minusMonths(span - 1L);
        Instant startInstant = start.atDay(1).atStartOfDay(ZONE).toInstant();
        Instant endInstant = current.plusMonths(1).atDay(1).atStartOfDay(ZONE).toInstant();

        List<Transaction> txns = transactionRepository
                .findByAccountIdAndCreatedAtBetween(acc.getId(), startInstant, endInstant);

        // Siapkan slot per bulan (urut lama → baru) lalu akumulasi pengeluaran.
        List<SpendingPointResponse> points = new ArrayList<>(span);
        for (int i = 0; i < span; i++) {
            YearMonth ym = start.plusMonths(i);
            points.add(SpendingPointResponse.builder()
                    .year(ym.getYear()).month(ym.getMonthValue())
                    .label(MONTH_ID[ym.getMonthValue() - 1])
                    .total(BigDecimal.ZERO)
                    .build());
        }
        for (Transaction t : txns) {
            if (t.getType() != TransactionType.TRANSFER_OUT) continue;
            YearMonth ym = YearMonth.from(t.getCreatedAt().atZone(ZONE));
            int idx = (int) start.until(ym, java.time.temporal.ChronoUnit.MONTHS);
            if (idx >= 0 && idx < span) {
                SpendingPointResponse p = points.get(idx);
                p.setTotal(p.getTotal().add(t.getAmount()));
            }
        }
        return points;
    }

    /**
     * Ringkasan Masuk vs Keluar untuk satu bulan. {@code month} format "YYYY-MM";
     * null/kosong = bulan berjalan.
     */
    @Transactional(readOnly = true)
    public MonthlySummaryResponse monthlySummary(String accountNumber, String month) {
        Account acc = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tidak ditemukan"));

        YearMonth ym = (month == null || month.isBlank()) ? YearMonth.now(ZONE) : YearMonth.parse(month);
        Instant start = ym.atDay(1).atStartOfDay(ZONE).toInstant();
        Instant end = ym.plusMonths(1).atDay(1).atStartOfDay(ZONE).toInstant();

        List<Transaction> txns = transactionRepository
                .findByAccountIdAndCreatedAtBetween(acc.getId(), start, end);

        BigDecimal totalIn = BigDecimal.ZERO;
        BigDecimal totalOut = BigDecimal.ZERO;
        for (Transaction t : txns) {
            if (t.getType() == TransactionType.TRANSFER_IN) totalIn = totalIn.add(t.getAmount());
            else if (t.getType() == TransactionType.TRANSFER_OUT) totalOut = totalOut.add(t.getAmount());
        }
        return MonthlySummaryResponse.builder()
                .month(ym.toString()).totalIn(totalIn).totalOut(totalOut)
                .build();
    }

    /** Top-up pocket: pindah dana dari Rekening Utama → pocket (atomik + ledger). */
    @Transactional(rollbackFor = Exception.class)
    public AccountResponse topUpPocket(String userEmail, String pocketNumber, BigDecimal amount) {
        return movePocket(userEmail, pocketNumber, amount, true);
    }

    /** Tarik pocket: pindah dana dari pocket → Rekening Utama (atomik + ledger). */
    @Transactional(rollbackFor = Exception.class)
    public AccountResponse withdrawPocket(String userEmail, String pocketNumber, BigDecimal amount) {
        return movePocket(userEmail, pocketNumber, amount, false);
    }

    /**
     * Perpindahan dana internal MAIN↔pocket. Meniru pola double-entry + lock ordering
     * {@code TransferService.execute}: kunci nomor rekening lebih kecil dulu (cegah deadlock),
     * debit/credit dalam satu @Transactional, catat sepasang baris ledger (kategori SAVINGS).
     */
    private AccountResponse movePocket(String userEmail, String pocketNumber, BigDecimal amount, boolean topup) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        Account pocketRef = accountRepository.findByAccountNumber(pocketNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Pocket tidak ditemukan"));
        if (pocketRef.getCategory() != AccountCategory.POCKET || !pocketRef.getUser().getId().equals(user.getId())) {
            throw new BusinessException("Pocket tidak valid", HttpStatus.BAD_REQUEST);
        }
        return doMove(user, pocketRef, amount, topup);
    }

    /**
     * Inti perpindahan dana MAIN↔pocket (lock-ordering + double-entry ledger + limit
     * kartu). Dipakai jalur manual ({@link #movePocket}) maupun auto-save terjadwal
     * ({@link #runAutoSave}). Pemanggil bertanggung jawab memvalidasi kepemilikan pocket.
     */
    private AccountResponse doMove(User user, Account pocketRef, BigDecimal amount, boolean topup) {
        String pocketNumber = pocketRef.getAccountNumber();
        Account mainRef = accountRepository.findFirstByUserIdAndCategory(user.getId(), AccountCategory.MAIN)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening utama tidak ditemukan"));

        String mainNo = mainRef.getAccountNumber();
        String firstNo = mainNo.compareTo(pocketNumber) < 0 ? mainNo : pocketNumber;
        String secondNo = firstNo.equals(mainNo) ? pocketNumber : mainNo;
        Account first = accountRepository.findByAccountNumberForUpdate(firstNo)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tidak ditemukan"));
        Account second = accountRepository.findByAccountNumberForUpdate(secondNo)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tidak ditemukan"));
        Account main = first.getAccountNumber().equals(mainNo) ? first : second;
        Account pocket = main == first ? second : first;

        Account source = topup ? main : pocket;
        Account dest = topup ? pocket : main;
        if (!source.canDebit(amount)) {
            throw new InsufficientBalanceException(topup ? "Saldo utama tidak mencukupi" : "Saldo pocket tidak mencukupi");
        }
        // Limit harian kartu: kena saat top-up (sumber = rekening utama yg punya
        // kartu). Withdraw bersumber dari pocket (tak punya kartu) → no-op.
        cardLimitService.enforce(source, amount);
        source.debit(amount);
        dest.credit(amount);

        String ref = UUID.randomUUID().toString();
        Transaction out = Transaction.builder()
                .referenceId(ref).account(source).type(TransactionType.TRANSFER_OUT)
                .status(TransactionStatus.SUCCESS).amount(amount).balanceAfter(source.getBalance())
                .counterpartyAccount(dest.getAccountNumber())
                .description(topup ? "Top up pocket " + pocket.getName() : "Tarik pocket " + pocket.getName())
                .category(SpendingCategory.SAVINGS).build();
        Transaction in = Transaction.builder()
                .referenceId(ref).account(dest).type(TransactionType.TRANSFER_IN)
                .status(TransactionStatus.SUCCESS).amount(amount).balanceAfter(dest.getBalance())
                .counterpartyAccount(source.getAccountNumber())
                .description(topup ? "Top up dari Saldo Utama" : "Tarik dari pocket " + pocket.getName())
                .build();
        transactionRepository.saveAll(List.of(out, in));

        return AccountResponse.from(pocket);
    }

    /**
     * Eksekusi satu siklus auto-save untuk sebuah pocket. Dijalankan oleh
     * {@code AutoSaveService} dalam transaksi TERPISAH ({@code REQUIRES_NEW}) supaya
     * kegagalan satu pocket tidak membatalkan pocket lain dalam siklus yang sama.
     *
     * Idempotent per interval: {@code autoSaveNextRunAt} selalu dimajukan setelah
     * diproses, jadi pocket tak akan diproses dua kali dalam satu periode meski
     * scheduler berjalan lebih sering.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void runAutoSave(Long pocketId) {
        Account pocket = accountRepository.findById(pocketId).orElse(null);
        if (pocket == null || pocket.getCategory() != AccountCategory.POCKET) return;
        AutoSaveRule rule = pocket.getAutoSaveRule();
        if (rule == null || !rule.isActive() || pocket.getAutoSaveAmount() == null) return;

        Instant now = Instant.now();
        // Guard re-entrancy: hanya proses bila memang sudah jatuh tempo.
        if (pocket.getAutoSaveNextRunAt() != null && pocket.getAutoSaveNextRunAt().isAfter(now)) return;

        User user = pocket.getUser();
        boolean targetReached = pocket.getTargetAmount() != null
                && pocket.getBalance().compareTo(pocket.getTargetAmount()) >= 0;

        if (targetReached) {
            // Target sudah tercapai → lewati pemindahan, tetap majukan jadwal.
            pocket.setAutoSaveNextRunAt(rule.nextRunFrom(now, ZONE));
            accountRepository.save(pocket);
            return;
        }

        // Jangan melebihi target: potong nominal pada siklus terakhir.
        BigDecimal amount = pocket.getAutoSaveAmount();
        if (pocket.getTargetAmount() != null) {
            BigDecimal remaining = pocket.getTargetAmount().subtract(pocket.getBalance());
            if (remaining.compareTo(amount) < 0) amount = remaining;
        }

        try {
            doMove(user, pocket, amount, true);
            notificationService.notify(user.getId(), NotificationCategory.ACCOUNT,
                    "Auto-save " + pocket.getName(),
                    formatIdr(amount) + " otomatis dipindahkan ke pocket " + pocket.getName() + ".",
                    pocket.getAccountNumber());
        } catch (InsufficientBalanceException e) {
            notificationService.notify(user.getId(), NotificationCategory.ACCOUNT,
                    "Auto-save tertunda",
                    "Saldo utama belum cukup untuk auto-save " + pocket.getName()
                            + " " + formatIdr(amount) + ". Dicoba lagi periode berikutnya.",
                    pocket.getAccountNumber());
        }

        pocket.setAutoSaveNextRunAt(rule.nextRunFrom(now, ZONE));
        accountRepository.save(pocket);
    }

    /** Format rupiah untuk teks notifikasi ("Rp 150.000"). */
    private static String formatIdr(BigDecimal amount) {
        return "Rp " + String.format(java.util.Locale.forLanguageTag("id-ID"), "%,d", amount.longValue());
    }

    /**
     * Breakdown pengeluaran (TRANSFER_OUT) per kategori untuk satu bulan. {@code month}
     * format "YYYY-MM"; null/kosong = bulan berjalan. Diurut dari nominal terbesar.
     */
    @Transactional(readOnly = true)
    public List<CategorySpendResponse> spendingByCategory(String accountNumber, String month) {
        Account acc = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tidak ditemukan"));

        YearMonth ym = (month == null || month.isBlank()) ? YearMonth.now(ZONE) : YearMonth.parse(month);
        Instant start = ym.atDay(1).atStartOfDay(ZONE).toInstant();
        Instant end = ym.plusMonths(1).atDay(1).atStartOfDay(ZONE).toInstant();

        List<Transaction> txns = transactionRepository
                .findByAccountIdAndCreatedAtBetween(acc.getId(), start, end);

        java.util.Map<SpendingCategory, BigDecimal> byCat = new java.util.EnumMap<>(SpendingCategory.class);
        for (Transaction t : txns) {
            if (t.getType() != TransactionType.TRANSFER_OUT) continue;
            SpendingCategory c = t.getCategory() != null ? t.getCategory() : SpendingCategory.OTHERS;
            byCat.merge(c, t.getAmount(), BigDecimal::add);
        }
        return byCat.entrySet().stream()
                .map(e -> CategorySpendResponse.builder()
                        .category(e.getKey().name()).label(e.getKey().getLabel()).total(e.getValue())
                        .build())
                .sorted((a, b) -> b.getTotal().compareTo(a.getTotal()))
                .toList();
    }

    /** Terjemahkan filter FE ("IN"/"OUT"/"MASUK"/"KELUAR") ke TransactionType, atau null. */
    private TransactionType parseType(String type) {
        if (type == null || type.isBlank() || type.equalsIgnoreCase("ALL") || type.equalsIgnoreCase("SEMUA")) {
            return null;
        }
        String t = type.trim().toUpperCase();
        return switch (t) {
            case "IN", "MASUK", "TRANSFER_IN" -> TransactionType.TRANSFER_IN;
            case "OUT", "KELUAR", "TRANSFER_OUT" -> TransactionType.TRANSFER_OUT;
            default -> null;
        };
    }
}
