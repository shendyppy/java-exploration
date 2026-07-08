package com.smbc.banking.config;

import com.smbc.banking.entity.Account;
import com.smbc.banking.entity.Card;
import com.smbc.banking.entity.Transaction;
import com.smbc.banking.entity.Notification;
import com.smbc.banking.entity.User;
import com.smbc.banking.enums.*;
import com.smbc.banking.repository.AccountRepository;
import com.smbc.banking.repository.CardRepository;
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

        // Demo pocket: sub-rekening tabungan tujuan ("Liburan") supaya fitur pocket
        // terlihat saat pertama login. Pocket = Account dengan category POCKET.
        accountRepository.save(Account.builder()
                .accountNumber("8001119999999").user(alice)
                .accountType(AccountType.SAVINGS).status(AccountStatus.ACTIVE)
                .balance(new BigDecimal("750000.0000")).currency("IDR")
                .category(AccountCategory.POCKET).name("Liburan").build());

        seedCards(aliceAcc, bobAcc);
        seedHistory(aliceAcc);
        seedNotifications(alice);

        log.info("Seed data selesai — login: alice@nabunk.test / password123");
    }

    private void seedCards(Account aliceAcc, Account bobAcc) {
        cardRepository.save(Card.builder()
                .account(aliceAcc).cardType(CardType.DEBIT).network("VISA")
                .productName("Nabunk Platinum").binPrefix("5312").last4("4821")
                .expiryMonth(9).expiryYear(2029).status(CardStatus.ACTIVE).build());

        cardRepository.save(Card.builder()
                .account(bobAcc).cardType(CardType.DEBIT).network("Mastercard")
                .productName("Nabunk Gold").binPrefix("4700").last4("1180")
                .expiryMonth(12).expiryYear(2028).status(CardStatus.ACTIVE).build());
    }

    /** (hari lalu, jenis, nominal, lawan transaksi, keterangan) */
    private record Seed(int daysAgo, TransactionType type, String amount, String counterparty, String desc) {}

    private void seedHistory(Account acc) {
        // Urut lama → baru agar saldo berjalan (balanceAfter) masuk akal.
        List<Seed> seeds = List.of(
                new Seed(95, TransactionType.TRANSFER_OUT, "3200000", "8009911223", "Sewa kantor"),
                new Seed(78, TransactionType.TRANSFER_IN,  "6800000", "8007766554", "Gaji"),
                new Seed(70, TransactionType.TRANSFER_OUT, "2100000", "8004455667", "Cicilan kendaraan"),
                new Seed(48, TransactionType.TRANSFER_OUT, "1500000", "8002222222222", "Transfer ke Bob"),
                new Seed(40, TransactionType.TRANSFER_IN,  "6800000", "8007766554", "Gaji"),
                new Seed(33, TransactionType.TRANSFER_OUT, "2800000", "8003344556", "Belanja bulanan"),
                new Seed(20, TransactionType.TRANSFER_IN,  "500000",  "8002222222222", "Refund"),
                new Seed(12, TransactionType.TRANSFER_OUT, "1200000", "8005566778", "Tagihan listrik"),
                new Seed(3,  TransactionType.TRANSFER_OUT, "350000",  "8008899001", "SPBU"),
                new Seed(1,  TransactionType.TRANSFER_IN,  "2500000", "8007766554", "Bonus proyek"),
                new Seed(0,  TransactionType.TRANSFER_OUT, "120000",  "8001122334", "QRIS Kopi Kenangan")
        );

        BigDecimal running = new BigDecimal("4000000"); // saldo awal ilustratif
        Instant now = Instant.now();
        for (Seed s : seeds) {
            BigDecimal amount = new BigDecimal(s.amount());
            running = s.type() == TransactionType.TRANSFER_IN ? running.add(amount) : running.subtract(amount);

            Transaction t = transactionRepository.save(Transaction.builder()
                    .referenceId("seed-" + s.daysAgo() + "-" + s.type())
                    .account(acc).type(s.type()).status(TransactionStatus.SUCCESS)
                    .amount(amount).balanceAfter(running)
                    .counterpartyAccount(s.counterparty()).description(s.desc())
                    .build());

            // createdAt di-set auditing ke "now"; backdate via SQL langsung.
            Instant when = now.minus(s.daysAgo(), ChronoUnit.DAYS).minus(s.daysAgo() % 7, ChronoUnit.HOURS);
            jdbc.update("UPDATE transactions SET created_at = ? WHERE id = ?", Timestamp.from(when), t.getId());
        }
    }

    /** Notifikasi sambutan agar panel bel tidak kosong saat demo. */
    private void seedNotifications(User alice) {
        notificationRepository.save(Notification.builder()
                .user(alice)
                .category(NotificationCategory.WELCOME)
                .title("Selamat datang di Nabunk")
                .body("Akun Anda siap digunakan. Coba transfer pertama Anda!")
                .build());
    }
}
