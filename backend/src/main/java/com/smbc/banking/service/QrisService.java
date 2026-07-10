package com.smbc.banking.service;

import com.smbc.banking.dto.request.QrisPayRequest;
import com.smbc.banking.dto.response.QrisInquiryResponse;
import com.smbc.banking.dto.response.TransactionResponse;
import com.smbc.banking.entity.Account;
import com.smbc.banking.entity.Transaction;
import com.smbc.banking.enums.AccountStatus;
import com.smbc.banking.enums.NotificationCategory;
import com.smbc.banking.enums.SpendingCategory;
import com.smbc.banking.enums.TransactionStatus;
import com.smbc.banking.enums.TransactionType;
import com.smbc.banking.exception.BusinessException;
import com.smbc.banking.exception.InsufficientBalanceException;
import com.smbc.banking.exception.ResourceNotFoundException;
import com.smbc.banking.repository.AccountRepository;
import com.smbc.banking.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * QRIS — pembayaran via scan QR. Berbeda dari transfer biasa:
 *  - TIDAK butuh OTP (pembayaran instan di merchant/kasir).
 *  - Tujuan di-encode dalam payload QR, bukan diketik user.
 *
 * Format payload Nabunk (bukan EMVCo interbank; format internal untuk demo):
 *   nabunk://pay?m=&lt;noRekMerchant&gt;&a=&lt;nominal opsional&gt;
 * Nomor rekening polos (semua digit) juga diterima sebagai QR statis.
 *
 * Secara akunting tetap DOUBLE-ENTRY (debit pembayar, credit merchant) dalam satu
 * @Transactional + pessimistic lock dengan urutan nomor rekening (cegah deadlock),
 * mengikuti pola {@link TransferService}.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class QrisService {

    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final CardLimitService cardLimitService;

    /** Hasil parse payload QR. amount null → QR statis. */
    private record QrPayload(String merchantAccount, BigDecimal amount) {
        boolean dynamic() { return amount != null; }
    }

    private QrPayload parse(String payload) {
        if (payload == null || payload.isBlank()) {
            throw new BusinessException("QR tidak valid", HttpStatus.BAD_REQUEST);
        }
        String p = payload.trim();

        // Kasus paling sederhana: hanya nomor rekening.
        if (p.matches("\\d{6,}")) {
            return new QrPayload(p, null);
        }

        int q = p.indexOf('?');
        if (!p.startsWith("nabunk://pay") || q < 0) {
            throw new BusinessException("Format QR tidak dikenali", HttpStatus.BAD_REQUEST);
        }
        String merchant = null;
        BigDecimal amount = null;
        for (String pair : p.substring(q + 1).split("&")) {
            int eq = pair.indexOf('=');
            if (eq < 0) continue;
            String key = pair.substring(0, eq);
            String val = URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8);
            if (key.equals("m")) merchant = val;
            else if (key.equals("a") && !val.isBlank()) {
                try {
                    BigDecimal a = new BigDecimal(val);
                    if (a.signum() > 0) amount = a;
                } catch (NumberFormatException ignored) { /* biarkan statis */ }
            }
        }
        if (merchant == null || !merchant.matches("\\d{6,}")) {
            throw new BusinessException("QR tidak memuat rekening merchant yang valid", HttpStatus.BAD_REQUEST);
        }
        return new QrPayload(merchant, amount);
    }

    /** Baca QR (sebelum bayar): resolve merchant dari payload. Nama diambil dari DB. */
    @Transactional(readOnly = true)
    public QrisInquiryResponse inquiry(String payload) {
        QrPayload qr = parse(payload);
        Account merchant = accountRepository.findByAccountNumber(qr.merchantAccount())
                .orElseThrow(() -> new ResourceNotFoundException("Merchant/penerima tidak ditemukan"));
        if (merchant.getStatus() != AccountStatus.ACTIVE) {
            throw new BusinessException("Rekening penerima tidak aktif", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        return QrisInquiryResponse.builder()
                .merchantAccountNumber(merchant.getAccountNumber())
                .merchantName(displayName(merchant))
                .currency(merchant.getCurrency())
                .amount(qr.amount())
                .dynamic(qr.dynamic())
                .build();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED, rollbackFor = Exception.class)
    public TransactionResponse pay(String actorEmail, String actorIp, QrisPayRequest req) {
        String ref = req.getIdempotencyKey() != null && !req.getIdempotencyKey().isBlank()
                ? req.getIdempotencyKey() : UUID.randomUUID().toString();

        // Idempotency: jika ref sudah pernah diproses, kembalikan sisi pembayar.
        List<Transaction> existing = transactionRepository.findByReferenceId(ref);
        if (!existing.isEmpty()) {
            return existing.stream()
                    .filter(t -> t.getType() == TransactionType.TRANSFER_OUT)
                    .findFirst()
                    .map(TransactionResponse::from)
                    .orElseThrow(() -> new BusinessException("Transaksi ambigu", HttpStatus.CONFLICT));
        }

        QrPayload qr = parse(req.getPayload());
        BigDecimal amount = qr.dynamic() ? qr.amount() : req.getAmount();
        if (amount == null || amount.signum() <= 0) {
            throw new BusinessException("Nominal pembayaran tidak valid", HttpStatus.BAD_REQUEST);
        }

        String fromNo = req.getFromAccountNumber();
        String toNo = qr.merchantAccount();
        if (fromNo.equals(toNo)) {
            throw new BusinessException("Tidak bisa membayar ke rekening sendiri", HttpStatus.BAD_REQUEST);
        }

        // Authorization: pembayar harus pemilik rekening asal.
        Account fromCheck = accountRepository.findByAccountNumber(fromNo)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening asal tidak ditemukan"));
        if (!fromCheck.getUser().getEmail().equalsIgnoreCase(actorEmail)) {
            throw new BusinessException("Bukan pemilik rekening", HttpStatus.FORBIDDEN);
        }

        // Lock ordering: nomor lebih kecil dulu → cegah deadlock.
        String firstNo = fromNo.compareTo(toNo) < 0 ? fromNo : toNo;
        String secondNo = firstNo.equals(fromNo) ? toNo : fromNo;
        Account first = accountRepository.findByAccountNumberForUpdate(firstNo)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tidak ditemukan: " + firstNo));
        Account second = accountRepository.findByAccountNumberForUpdate(secondNo)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening tidak ditemukan: " + secondNo));
        Account payer = first.getAccountNumber().equals(fromNo) ? first : second;
        Account merchant = payer == first ? second : first;

        if (payer.getStatus() != AccountStatus.ACTIVE) {
            throw new BusinessException("Rekening asal tidak aktif", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        if (merchant.getStatus() != AccountStatus.ACTIVE) {
            throw new BusinessException("Rekening penerima tidak aktif", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        if (!payer.getCurrency().equals(merchant.getCurrency())) {
            throw new BusinessException("Mata uang tidak sama", HttpStatus.BAD_REQUEST);
        }
        if (!payer.canDebit(amount)) {
            throw new InsufficientBalanceException("Saldo tidak mencukupi");
        }
        cardLimitService.enforce(payer, amount);

        payer.debit(amount);
        merchant.credit(amount);

        String merchantName = displayName(merchant);
        SpendingCategory category = req.getCategory() != null ? req.getCategory() : SpendingCategory.SHOPPING;

        Transaction out = Transaction.builder()
                .referenceId(ref)
                .account(payer)
                .type(TransactionType.TRANSFER_OUT)
                .status(TransactionStatus.SUCCESS)
                .amount(amount)
                .balanceAfter(payer.getBalance())
                .counterpartyAccount(merchant.getAccountNumber())
                .description("QRIS " + merchantName)
                .category(category)
                .build();

        Transaction in = Transaction.builder()
                .referenceId(ref)
                .account(merchant)
                .type(TransactionType.TRANSFER_IN)
                .status(TransactionStatus.SUCCESS)
                .amount(amount)
                .balanceAfter(merchant.getBalance())
                .counterpartyAccount(payer.getAccountNumber())
                .description("Pembayaran QRIS dari " + payer.getUser().getFullName())
                .build();

        transactionRepository.saveAll(List.of(out, in));

        auditService.record(payer.getUser().getId(), actorEmail, "QRIS_PAYMENT",
                "Transaction", ref, actorIp,
                "amount=" + amount + " to=" + merchant.getAccountNumber());

        log.info("QRIS pay ref={} amount={} from={} to={}", ref, amount,
                payer.getAccountNumber(), merchant.getAccountNumber());

        // Notifikasi best-effort (tak boleh menggagalkan pembayaran yang sukses).
        try {
            String amt = moneyLabel(amount, payer.getCurrency());
            notificationService.notify(payer.getUser().getId(), NotificationCategory.TRANSFER_OUT,
                    "Pembayaran QRIS berhasil", amt + " ke " + merchantName, ref);
            Long merchantUserId = merchant.getUser().getId();
            if (!merchantUserId.equals(payer.getUser().getId())) {
                notificationService.notify(merchantUserId, NotificationCategory.TRANSFER_IN,
                        "Pembayaran QRIS masuk", amt + " dari " + payer.getUser().getFullName(), ref);
            }
        } catch (Exception ex) {
            log.warn("Notifikasi QRIS gagal (best-effort) ref={} : {}", ref, ex.toString());
        }

        return TransactionResponse.from(out);
    }

    /** Nama tampilan penerima: pakai nama merchant di Account.name, fallback nama user. */
    private static String displayName(Account acc) {
        return acc.getName() != null && !acc.getName().isBlank()
                ? acc.getName() : acc.getUser().getFullName();
    }

    private static String moneyLabel(BigDecimal amount, String currency) {
        if ("IDR".equalsIgnoreCase(currency) || "JPY".equalsIgnoreCase(currency)) {
            long whole = amount.setScale(0, RoundingMode.HALF_UP).longValue();
            return "Rp " + String.format(Locale.ROOT, "%,d", whole).replace(",", ".");
        }
        return currency + " " + amount.toPlainString();
    }
}
