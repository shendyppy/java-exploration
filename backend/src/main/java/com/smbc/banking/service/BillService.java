package com.smbc.banking.service;

import com.smbc.banking.dto.request.BillInquiryRequest;
import com.smbc.banking.dto.response.BillInquiryResponse;
import com.smbc.banking.dto.response.BillPaymentResponse;
import com.smbc.banking.dto.response.BillerResponse;
import com.smbc.banking.entity.Account;
import com.smbc.banking.entity.BillPayment;
import com.smbc.banking.entity.Transaction;
import com.smbc.banking.entity.User;
import com.smbc.banking.enums.AccountCategory;
import com.smbc.banking.enums.Biller;
import com.smbc.banking.enums.NotificationCategory;
import com.smbc.banking.enums.SpendingCategory;
import com.smbc.banking.enums.TransactionStatus;
import com.smbc.banking.enums.TransactionType;
import com.smbc.banking.exception.BusinessException;
import com.smbc.banking.exception.InsufficientBalanceException;
import com.smbc.banking.exception.ResourceNotFoundException;
import com.smbc.banking.repository.AccountRepository;
import com.smbc.banking.repository.BillPaymentRepository;
import com.smbc.banking.repository.TransactionRepository;
import com.smbc.banking.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

/**
 * Bayar Tagihan. Katalog biller = konstanta enum. Pembayaran memotong Rekening Utama
 * + mencatat ledger (kategori BILLS) + menyimpan riwayat BillPayment.
 */
@Service
@RequiredArgsConstructor
public class BillService {

    private final BillPaymentRepository billPaymentRepository;
    private final AccountRepository accountRepository;
    private final UserRepository userRepository;
    private final TransactionRepository transactionRepository;
    private final NotificationService notificationService;
    private final CardLimitService cardLimitService;

    private static final ZoneId ZONE = ZoneId.of("Asia/Jakarta");
    private static final String[] MONTHS = {
            "Januari", "Februari", "Maret", "April", "Mei", "Juni",
            "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    };

    public List<BillerResponse> billers() {
        return Arrays.stream(Biller.values()).map(BillerResponse::from).toList();
    }

    private static String currentPeriod() {
        YearMonth ym = YearMonth.now(ZONE);
        return MONTHS[ym.getMonthValue() - 1] + " " + ym.getYear();
    }

    @Transactional(readOnly = true)
    public BillInquiryResponse inquiry(String userEmail, BillInquiryRequest req) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        if (req.getCustomerId() == null || req.getCustomerId().replaceAll("\\D", "").length() < 6) {
            throw new BusinessException("Nomor pelanggan terlalu pendek, cek lagi ya", HttpStatus.BAD_REQUEST);
        }
        Biller b = req.getBiller();
        return BillInquiryResponse.builder()
                .biller(b.name()).billerLabel(b.getLabel())
                .customerId(req.getCustomerId())
                .customerName(user.getFullName().toUpperCase())
                .period(currentPeriod())
                .amount(b.getSampleAmount())
                .build();
    }

    @Transactional(rollbackFor = Exception.class)
    public BillPaymentResponse pay(String userEmail, BillInquiryRequest req) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        Biller b = req.getBiller();
        String customerId = req.getCustomerId() != null ? req.getCustomerId() : "";
        if (customerId.replaceAll("\\D", "").length() < 6) {
            throw new BusinessException("Nomor pelanggan tidak valid", HttpStatus.BAD_REQUEST);
        }
        BigDecimal amount = b.getSampleAmount();
        String period = currentPeriod();

        Account main = accountRepository.findFirstByUserIdAndCategory(user.getId(), AccountCategory.MAIN)
                .orElseThrow(() -> new ResourceNotFoundException("Rekening utama tidak ditemukan"));
        Account locked = accountRepository.findByAccountNumberForUpdate(main.getAccountNumber())
                .orElseThrow(() -> new ResourceNotFoundException("Rekening utama tidak ditemukan"));
        if (!locked.canDebit(amount)) {
            throw new InsufficientBalanceException("Saldo utama tidak mencukupi");
        }
        cardLimitService.enforce(locked, amount);
        locked.debit(amount);

        String ref = UUID.randomUUID().toString();
        transactionRepository.save(Transaction.builder()
                .referenceId(ref).account(locked).type(TransactionType.TRANSFER_OUT)
                .status(TransactionStatus.SUCCESS).amount(amount).balanceAfter(locked.getBalance())
                .counterpartyAccount(customerId)
                .description(b.getLabel() + " · " + period)
                .category(SpendingCategory.BILLS).build());

        BillPayment saved = billPaymentRepository.save(BillPayment.builder()
                .user(user).biller(b).customerId(customerId).amount(amount).period(period).build());

        try {
            notificationService.notify(user.getId(), NotificationCategory.TRANSFER_OUT,
                    "Tagihan dibayar", b.getLabel() + " · " + period, ref);
        } catch (Exception ignored) { /* best-effort */ }

        return BillPaymentResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<BillPaymentResponse> history(String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        return billPaymentRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(BillPaymentResponse::from).toList();
    }
}
