package com.smbc.banking.config;

import com.smbc.banking.entity.Account;
import com.smbc.banking.entity.BillPayment;
import com.smbc.banking.entity.Card;
import com.smbc.banking.entity.Deposit;
import com.smbc.banking.entity.SplitBill;
import com.smbc.banking.entity.Transaction;
import com.smbc.banking.entity.Notification;
import com.smbc.banking.entity.User;
import com.smbc.banking.enums.*;
import com.smbc.banking.repository.AccountRepository;
import com.smbc.banking.repository.BillPaymentRepository;
import com.smbc.banking.repository.CardRepository;
import com.smbc.banking.repository.DepositRepository;
import com.smbc.banking.repository.SplitBillRepository;
import com.smbc.banking.repository.TransactionRepository;
import com.smbc.banking.repository.NotificationRepository;
import com.smbc.banking.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Seed data untuk profile "local". Tidak jalan di prod (guard @Profile).
 *
 * Login:
 *   alice@nabunk.test / password123  → rekening 8001111111111
 *   bob@nabunk.test   / password123  → rekening 8002222222222
 *
 * Juga men-seed kartu debit + riwayat transaksi historis (dibackdate) supaya
 * fitur Kartu, Arus Pengeluaran, dan Mutasi punya data yang terlihat.
 */
@Slf4j
@Component
@Profile("local")
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final CardRepository cardRepository;
    private final TransactionRepository transactionRepository;
    private final NotificationRepository notificationRepository;
    private final BillPaymentRepository billPaymentRepository;
    private final SplitBillRepository splitBillRepository;
    private final DepositRepository depositRepository;
    private final PasswordEncoder passwordEncoder;
    private final JdbcTemplate jdbc;

    @Override
    public void run(String... args) {
        if (userRepository.count() > 0) return;

        User alice = userRepository.save(User.builder()
                .fullName("Alice Wibowo").email("alice@nabunk.test").phoneNumber("+628111111111")
                .passwordHash(passwordEncoder.encode("password123"))
                .role(User.Role.CUSTOMER).active(true).build());

        User bob = userRepository.save(User.builder()
                .fullName("Bob Santoso").email("bob@nabunk.test").phoneNumber("+628222222222")
                .passwordHash(passwordEncoder.encode("password123"))
                .role(User.Role.CUSTOMER).active(true).build());

        Account aliceAcc = accountRepository.save(Account.builder()
                .accountNumber("8001111111111").user(alice)
                .accountType(AccountType.SAVINGS).status(AccountStatus.ACTIVE)
                .balance(new BigDecimal("5000000.0000")).currency("IDR")
                .category(AccountCategory.MAIN).build());

        Account bobAcc = accountRepository.save(Account.builder()
                .accountNumber("8002222222222").user(bob)
                .accountType(AccountType.SAVINGS).status(AccountStatus.ACTIVE)
                .balance(new BigDecimal("1000000.0000")).currency("IDR")
                .category(AccountCategory.MAIN).build());

        // Demo pockets: sub-rekening tabungan tujuan supaya fitur pocket + scroll
        // horizontal di Beranda langsung terlihat kaya. Pocket = Account category POCKET.
        // (no, saldo, nama, target, ikon, aturan auto-save, nominal auto-save) —
        // target/auto-save null = tanpa. "Liburan Bali" dijadwalkan LAMPAU agar
        // scheduler auto-save langsung jalan pada siklus pertama (mudah diverifikasi).
        record P(String no, String balance, String name, String target,
                 String icon, AutoSaveRule rule, String autoAmt) {}
        List<P> pockets = List.of(
                new P("8001119999999", "9200000",  "Dana Darurat", "15000000", "shield-checkmark", AutoSaveRule.MONTHLY, "500000"),
                new P("8001119999998", "3400000",  "Liburan Bali", "8000000",  "airplane",         AutoSaveRule.WEEKLY,  "150000"),
                new P("8001119999997", "11800000", "Laptop Baru",  "22000000", "hardware-chip",    AutoSaveRule.NONE,    null),
                new P("8001119999996", "1750000",  "Dana Nikah",   "50000000", "diamond",          AutoSaveRule.NONE,    null),
                new P("8001119999995", "620000",   "Jajan",        null,       "restaurant",       AutoSaveRule.NONE,    null)
        );
        for (P p : pockets) {
            boolean auto = p.rule() != AutoSaveRule.NONE;
            // Pocket auto-save pertama ("Liburan Bali") dibuat jatuh tempo (kemarin);
            // lainnya dijadwalkan ke interval berikutnya secara normal.
            Instant nextRun = !auto ? null
                    : (p.no().equals("8001119999998")
                        ? Instant.now().minus(1, ChronoUnit.HOURS)
                        : p.rule().nextRunFrom(Instant.now(), ZoneId.of("Asia/Jakarta")));
            accountRepository.save(Account.builder()
                    .accountNumber(p.no()).user(alice)
                    .accountType(AccountType.SAVINGS).status(AccountStatus.ACTIVE)
                    .balance(new BigDecimal(p.balance() + ".0000")).currency("IDR")
                    .category(AccountCategory.POCKET).name(p.name())
                    .targetAmount(p.target() == null ? null : new BigDecimal(p.target() + ".0000"))
                    .iconKey(p.icon())
                    .autoSaveRule(p.rule())
                    .autoSaveAmount(auto ? new BigDecimal(p.autoAmt() + ".0000") : null)
                    .autoSaveNextRunAt(nextRun)
                    .build());
        }

        seedMerchants();
        seedCards(aliceAcc, bobAcc);
        seedHistory(aliceAcc);
        seedBills(alice);
        seedSplits(alice);
        seedDeposit(alice, aliceAcc);
        seedNotifications(alice);

        log.info("Seed data selesai — login: alice@nabunk.test / password123");
    }

    /**
     * Merchant demo untuk fitur QRIS. Satu user sistem "Nabunk Merchant" memegang
     * beberapa rekening penerima; nama toko disimpan di Account.name. QR demo
     * (docs/qris-demo/) mengarah ke nomor rekening ini.
     */
    private void seedMerchants() {
        User merchantUser = userRepository.save(User.builder()
                .fullName("Nabunk Merchant").email("merchant@nabunk.test").phoneNumber("+628900000000")
                .passwordHash(passwordEncoder.encode("password123"))
                .role(User.Role.CUSTOMER).active(true).build());

        record M(String no, String name) {}
        List<M> merchants = List.of(
                new M("8009900001", "Kopi Kina Senopati"),
                new M("8009900002", "Warung Padang Sederhana"),
                new M("8009900003", "Tokopedia Official Store")
        );
        for (M m : merchants) {
            accountRepository.save(Account.builder()
                    .accountNumber(m.no()).user(merchantUser)
                    .accountType(AccountType.CHECKING).status(AccountStatus.ACTIVE)
                    .balance(BigDecimal.ZERO).currency("IDR")
                    .category(AccountCategory.MAIN).name(m.name()).build());
        }
    }

    private void seedCards(Account aliceAcc, Account bobAcc) {
        cardRepository.save(Card.builder()
                .account(aliceAcc).cardType(CardType.DEBIT).network("VISA")
                .productName("Nabunk Platinum").binPrefix("5312").last4("4821")
                .expiryMonth(9).expiryYear(2029).status(CardStatus.ACTIVE)
                .dailyLimit(new BigDecimal("10000000")).build());

        cardRepository.save(Card.builder()
                .account(bobAcc).cardType(CardType.DEBIT).network("Mastercard")
                .productName("Nabunk Gold").binPrefix("4700").last4("1180")
                .expiryMonth(12).expiryYear(2028).status(CardStatus.ACTIVE)
                .dailyLimit(new BigDecimal("10000000")).build());
    }

    /** (hari lalu, jenis, nominal, lawan transaksi, keterangan, kategori) */
    private record Seed(int daysAgo, TransactionType type, String amount, String counterparty, String desc,
                        SpendingCategory cat) {}

    private void seedHistory(Account acc) {
        // Urut lama → baru agar saldo berjalan (balanceAfter) masuk akal. Kategori
        // disematkan pada TRANSFER_OUT supaya breakdown Insights kaya. Banyak transaksi
        // di bulan berjalan (daysAgo kecil) agar chart kategori bulan ini terisi.
        List<Seed> seeds = List.of(
                new Seed(95, TransactionType.TRANSFER_OUT, "3200000", "8009911223", "Sewa kantor", SpendingCategory.BILLS),
                new Seed(78, TransactionType.TRANSFER_IN,  "6800000", "8007766554", "Gaji", null),
                new Seed(70, TransactionType.TRANSFER_OUT, "2100000", "8004455667", "Cicilan kendaraan", SpendingCategory.TRANSPORT),
                new Seed(48, TransactionType.TRANSFER_OUT, "1500000", "8002222222222", "Transfer ke Bob", SpendingCategory.TRANSFER),
                new Seed(40, TransactionType.TRANSFER_IN,  "6800000", "8007766554", "Gaji", null),
                new Seed(33, TransactionType.TRANSFER_OUT, "2800000", "8003344556", "Belanja bulanan", SpendingCategory.SHOPPING),
                new Seed(20, TransactionType.TRANSFER_IN,  "500000",  "8002222222222", "Refund", null),
                // ==== bulan berjalan (beragam kategori) ====
                new Seed(9,  TransactionType.TRANSFER_OUT, "180000",  "8001122334", "Supermarket Ranch", SpendingCategory.SHOPPING),
                new Seed(8,  TransactionType.TRANSFER_OUT, "95000",   "8001122334", "Kopi Kina Senopati", SpendingCategory.FOOD),
                new Seed(7,  TransactionType.TRANSFER_OUT, "1200000", "8005566778", "Tagihan listrik PLN", SpendingCategory.BILLS),
                new Seed(6,  TransactionType.TRANSFER_OUT, "250000",  "8008899001", "Isi bensin Pertamina", SpendingCategory.TRANSPORT),
                new Seed(5,  TransactionType.TRANSFER_OUT, "320000",  "8003344556", "Nonton & makan malam", SpendingCategory.ENTERTAINMENT),
                new Seed(4,  TransactionType.TRANSFER_OUT, "145000",  "8001122334", "GoFood makan siang", SpendingCategory.FOOD),
                new Seed(3,  TransactionType.TRANSFER_OUT, "420000",  "8003344556", "Belanja bulanan", SpendingCategory.SHOPPING),
                new Seed(2,  TransactionType.TRANSFER_OUT, "88000",   "8008899001", "Grab ke kantor", SpendingCategory.TRANSPORT),
                new Seed(1,  TransactionType.TRANSFER_IN,  "2500000", "8007766554", "Bonus proyek", null),
                new Seed(0,  TransactionType.TRANSFER_OUT, "62000",   "8001122334", "QRIS Kopi Kenangan", SpendingCategory.FOOD)
        );

        BigDecimal running = new BigDecimal("4000000"); // saldo awal ilustratif
        Instant now = Instant.now();
        int i = 0;
        for (Seed s : seeds) {
            BigDecimal amount = new BigDecimal(s.amount());
            running = s.type() == TransactionType.TRANSFER_IN ? running.add(amount) : running.subtract(amount);

            Transaction t = transactionRepository.save(Transaction.builder()
                    .referenceId("seed-" + (i++) + "-" + s.daysAgo() + "-" + s.type())
                    .account(acc).type(s.type()).status(TransactionStatus.SUCCESS)
                    .amount(amount).balanceAfter(running)
                    .counterpartyAccount(s.counterparty()).description(s.desc())
                    .category(s.cat())
                    .build());

            // createdAt di-set auditing ke "now"; backdate via SQL langsung.
            Instant when = now.minus(s.daysAgo(), ChronoUnit.DAYS).minus(s.daysAgo() % 7, ChronoUnit.HOURS);
            jdbc.update("UPDATE transactions SET created_at = ? WHERE id = ?", Timestamp.from(when), t.getId());
        }
    }

    /** Riwayat tagihan historis (+ backdate) supaya halaman Tagihan tidak kosong. */
    private void seedBills(User user) {
        record B(int daysAgo, Biller biller, String customerId, String amount, String period) {}
        List<B> bills = List.of(
                new B(35, Biller.PLN, "532101234567", "455000", "Juni 2026"),
                new B(33, Biller.INTERNET, "1220098877", "389000", "Juni 2026"),
                new B(6,  Biller.BPJS, "0001234567890", "150000", "Juli 2026")
        );
        Instant now = Instant.now();
        for (B b : bills) {
            BillPayment saved = billPaymentRepository.save(BillPayment.builder()
                    .user(user).biller(b.biller()).customerId(b.customerId())
                    .amount(new BigDecimal(b.amount())).period(b.period()).build());
            Instant when = now.minus(b.daysAgo(), ChronoUnit.DAYS);
            jdbc.update("UPDATE bill_payments SET created_at = ? WHERE id = ?", Timestamp.from(when), saved.getId());
        }
    }

    /** Patungan contoh untuk halaman Split Bill. */
    private void seedSplits(User user) {
        splitBillRepository.save(SplitBill.builder()
                .user(user).name("Makan malam Sabtu").totalAmount(new BigDecimal("480000"))
                .participantCount(4).perPerson(new BigDecimal("120000")).paidCount(2).build());
        splitBillRepository.save(SplitBill.builder()
                .user(user).name("Patungan kado Maya").totalAmount(new BigDecimal("300000"))
                .participantCount(3).perPerson(new BigDecimal("100000")).paidCount(3).build());
    }

    /** Satu deposito aktif supaya halaman Deposito punya data "deposito aktif". */
    private void seedDeposit(User user, Account main) {
        BigDecimal principal = new BigDecimal("25000000.0000");
        BigDecimal rate = new BigDecimal("4.50");
        BigDecimal interest = new BigDecimal("562500.0000"); // 25jt × 4.5% × 6/12
        Instant start = Instant.now().minus(20, ChronoUnit.DAYS);
        Instant maturity = start.plus(180, ChronoUnit.DAYS);
        depositRepository.save(Deposit.builder()
                .user(user).sourceAccount(main.getAccountNumber())
                .principal(principal).tenorMonths(6).ratePercent(rate)
                .interest(interest).totalPayout(principal.add(interest))
                .startAt(start).maturityAt(maturity).status(DepositStatus.ACTIVE).build());
    }

    /**
     * Notifikasi demo beragam jenis + backdate supaya layar Notifikasi terlihat
     * kaya & terkelompok per hari (Hari Ini / Kemarin), seperti prototype.
     * (jam lalu, kategori, judul, isi, sudah dibaca?)
     */
    private void seedNotifications(User alice) {
        record N(int hoursAgo, NotificationCategory cat, String title, String body, boolean read) {}
        List<N> notifs = List.of(
                new N(2,  NotificationCategory.TRANSFER_OUT, "Pembayaran QRIS berhasil",
                        "Rp 38.000 di Kopi Kina Senopati, cashback Rp 9.500 masuk saldo.", false),
                new N(4,  NotificationCategory.ACCOUNT, "Auto-save Liburan Bali",
                        "Rp 150.000 otomatis dipindahkan ke pocket Liburan Bali.", false),
                new N(6,  NotificationCategory.TRANSFER_IN, "Gaji bulanan masuk",
                        "Rp 6.800.000 dari PT Nusantara Digital.", true),
                new N(26, NotificationCategory.TRANSFER_IN, "Patungan diterima",
                        "Budi Santoso membayar Rp 60.000 untuk \"Nobar final futsal\".", true),
                new N(30, NotificationCategory.ACCOUNT, "Tagihan listrik jatuh tempo",
                        "Tagihan PLN jatuh tempo 3 hari lagi. Bayar biar nggak kena denda.", true),
                new N(72, NotificationCategory.WELCOME, "Selamat datang di Nabunk",
                        "Akun Anda siap digunakan. Coba transfer pertama Anda!", true)
        );
        for (N n : notifs) {
            Notification saved = notificationRepository.save(Notification.builder()
                    .user(alice).category(n.cat()).title(n.title()).body(n.body())
                    .readAt(n.read() ? Instant.now() : null)
                    .build());
            Instant when = Instant.now().minus(n.hoursAgo(), ChronoUnit.HOURS);
            jdbc.update("UPDATE notifications SET created_at = ? WHERE id = ?", Timestamp.from(when), saved.getId());
        }
    }
}
