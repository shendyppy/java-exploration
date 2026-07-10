package com.smbc.banking.service;

import com.smbc.banking.dto.request.TransferRequest;
import com.smbc.banking.dto.response.TransactionResponse;
import com.smbc.banking.entity.Account;
import com.smbc.banking.entity.Transaction;
import com.smbc.banking.enums.AccountStatus;
import com.smbc.banking.enums.TransactionStatus;
import com.smbc.banking.enums.NotificationCategory;
import com.smbc.banking.enums.SpendingCategory;
import com.smbc.banking.enums.TransactionType;
import com.smbc.banking.exception.BusinessException;
import com.smbc.banking.exception.InsufficientBalanceException;
import com.smbc.banking.exception.ResourceNotFoundException;
import com.smbc.banking.repository.AccountRepository;
import com.smbc.banking.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * TRANSFER — bagian paling sensitif di banking. Harus ATOMIC.
 *
 * Prinsip:
 *  1. Semua langkah (debit sender, credit receiver, insert 2 ledger row) HARUS SATU transaksi.
 *     Kalau salah satu gagal → rollback semua. Ini fungsi @Transactional.
 *
 *  2. IDEMPOTENCY: kalau client retry (network flaky), kita cek referenceId yang sama.
 *     Kalau sudah ada → balikin hasil lama, jangan double-post.
 *
 *  3. LOCKING: PESSIMISTIC_WRITE untuk mencegah concurrent modification.
 *     Kita SELALU lock account dengan account_number lebih kecil dulu → prevent deadlock.
 *
 *  4. ACCOUNTING RULE: debit + credit dalam satu double-entry. Tidak boleh saldo total berubah.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TransferService {

    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final OtpService otpService;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final CardLimitService cardLimitService;

    /**
     * Dev-only: kalau true, OTP dikembalikan di response supaya frontend bisa
     * menampilkannya (tanpa perlu SMS/Twilio). WAJIB false di production.
     */
    @Value("${app.otp.expose-in-response:false}")
    private boolean exposeOtpInResponse;

    /**
     * Step-1: user request transfer TANPA otp → server generate & kirim OTP via Twilio.
     * Tidak boleh mengunci saldo di sini (biar cepat), hanya validasi ringan.
     */
    @Transactional(readOnly = true)
    public String requestOtp(String actorEmail, TransferRequest req) {
        Account from = accountRepository.findByAccountNumber(req.getFromAccountNumber())
                .orElseThrow(() -> new ResourceNotFoundException("Rekening asal tidak ditemukan"));
        if (from.getStatus() != AccountStatus.ACTIVE) {
            throw new BusinessException("Rekening asal tidak aktif", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        // Pastikan pemilik rekening adalah user yang login (authorization check)
        if (!from.getUser().getEmail().equalsIgnoreCase(actorEmail)) {
            throw new BusinessException("Bukan pemilik rekening", HttpStatus.FORBIDDEN);
        }
        String otp = otpService.generateAndSend(from.getUser().getPhoneNumber(), req.getIdempotencyKey());
        return exposeOtpInResponse ? otp : null;
    }

    /**
     * Step-2: user submit dengan otp → eksekusi transfer.
     *
     * @Transactional dengan isolation SERIALIZABLE agak konservatif. Untuk demo cukup default (READ_COMMITTED)
     * + pessimistic lock manual. Kalau interviewer nanya, ini alasannya.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED, rollbackFor = Exception.class)
    public TransactionResponse execute(String actorEmail, String actorIp, TransferRequest req) {
        // Idempotency: cek dulu
        List<Transaction> existing = transactionRepository.findByReferenceId(req.getIdempotencyKey());
        if (!existing.isEmpty()) {
            // Return transaksi dari sisi sender (TRANSFER_OUT)
            return existing.stream()
                    .filter(t -> t.getType() == TransactionType.TRANSFER_OUT)
                    .findFirst()
                    .map(TransactionResponse::from)
                    .orElseThrow(() -> new BusinessException("Transaksi ambigu", HttpStatus.CONFLICT));
        }

        // Validasi OTP
        Account from = accountRepository.findByAccountNumber(req.getFromAccountNumber())
                .orElseThrow(() -> new ResourceNotFoundException("Rekening asal tidak ditemukan"));
        otpService.verify(from.getUser().getPhoneNumber(), req.getIdempotencyKey(), req.getOtp());

        // Authorization
        if (!from.getUser().getEmail().equalsIgnoreCase(actorEmail)) {
            throw new BusinessException("Bukan pemilik rekening", HttpStatus.FORBIDDEN);
        }
        if (req.getFromAccountNumber().equals(req.getToAccountNumber())) {
            throw new BusinessException("Rekening tujuan tidak boleh sama dengan asal", HttpStatus.BAD_REQUEST);
        }

        // === Lock ordering: nomor rekening lebih kecil dulu, cegah deadlock ===
        String firstNumber = req.getFromAccountNumber().compareTo(req.getToAccountNumber()) < 0
                ? req.getFromAccountNumber() : req.getToAccountNumber();
        String secondNumber = firstNumber.equals(req.getFromAccountNumber())
                ? req.getToAccountNumber() : req.getFromAccountNumber();

        Account firstLocked = accountRepository.findByAccountNumberForUpdate(firstNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tidak ditemukan: " + firstNumber));
        Account secondLocked = accountRepository.findByAccountNumberForUpdate(secondNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tidak ditemukan: " + secondNumber));

        Account sender = firstLocked.getAccountNumber().equals(req.getFromAccountNumber())
                ? firstLocked : secondLocked;
        Account receiver = sender == firstLocked ? secondLocked : firstLocked;

        // Business checks
        if (sender.getStatus() != AccountStatus.ACTIVE) {
            throw new BusinessException("Rekening asal tidak aktif", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        if (receiver.getStatus() != AccountStatus.ACTIVE) {
            throw new BusinessException("Rekening tujuan tidak aktif", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        if (!sender.canDebit(req.getAmount())) {
            throw new InsufficientBalanceException("Saldo tidak mencukupi");
        }
        if (!sender.getCurrency().equals(receiver.getCurrency())) {
            throw new BusinessException("Mata uang tidak sama (cross-currency belum didukung)", HttpStatus.BAD_REQUEST);
        }
        // Limit harian kartu (sebelum debit agar tidak ada pengeluaran lolos).
        cardLimitService.enforce(sender, req.getAmount());

        // Debit-Credit atomic (di dalam @Transactional)
        sender.debit(req.getAmount());
        receiver.credit(req.getAmount());

        String ref = req.getIdempotencyKey() != null ? req.getIdempotencyKey() : UUID.randomUUID().toString();

        Transaction out = Transaction.builder()
                .referenceId(ref)
                .account(sender)
                .type(TransactionType.TRANSFER_OUT)
                .status(TransactionStatus.SUCCESS)
                .amount(req.getAmount())
                .balanceAfter(sender.getBalance())
                .counterpartyAccount(receiver.getAccountNumber())
                .description(req.getDescription())
                .category(req.getCategory() != null ? req.getCategory() : SpendingCategory.TRANSFER)
                .build();

        Transaction in = Transaction.builder()
                .referenceId(ref)
                .account(receiver)
                .type(TransactionType.TRANSFER_IN)
                .status(TransactionStatus.SUCCESS)
                .amount(req.getAmount())
                .balanceAfter(receiver.getBalance())
                .counterpartyAccount(sender.getAccountNumber())
                .description(req.getDescription())
                .build();

        transactionRepository.saveAll(List.of(out, in));

        auditService.record(sender.getUser().getId(), actorEmail, "TRANSFER_EXECUTED",
                "Transaction", ref, actorIp,
                "amount=" + req.getAmount() + " to=" + receiver.getAccountNumber());

        log.info("Transfer executed ref={} amount={} from={} to={}",
                ref, req.getAmount(), sender.getAccountNumber(), receiver.getAccountNumber());

        // Notifikasi real-time (best-effort) — TIDAK boleh menggagalkan transfer yang sukses.
        // Persist ikut txn ini (Propagation.REQUIRED di NotificationService) → commit atomik
        // bersama ledger; push live via NotificationBus. try/catch defensif: bus bermasalah
        // tidak boleh memutar balik transfer.
        try {
            String amt = moneyLabel(req.getAmount(), sender.getCurrency());
            Long senderId = sender.getUser().getId();
            Long receiverId = receiver.getUser().getId();
            String senderName = sender.getUser().getFullName();
            String receiverName = receiver.getUser().getFullName();
            notificationService.notify(senderId, NotificationCategory.TRANSFER_OUT,
                    "Transfer keluar berhasil", amt + " ke " + receiverName, ref);
            if (!receiverId.equals(senderId)) {
                notificationService.notify(receiverId, NotificationCategory.TRANSFER_IN,
                        "Transfer masuk", amt + " dari " + senderName, ref);
            }
        } catch (Exception ex) {
            log.warn("Notifikasi transfer gagal (best-effort) ref={} : {}", ref, ex.toString());
        }

        return TransactionResponse.from(out);
    }

    /** Label uang singkat untuk body notifikasi (IDR/JPY tanpa desimal, pemisah ribuan). */
    private static String moneyLabel(BigDecimal amount, String currency) {
        if ("IDR".equalsIgnoreCase(currency) || "JPY".equalsIgnoreCase(currency)) {
            long whole = amount.setScale(0, RoundingMode.HALF_UP).longValue();
            return "Rp " + String.format(Locale.ROOT, "%,d", whole).replace(",", ".");
        }
        return currency + " " + amount.toPlainString();
    }
}
