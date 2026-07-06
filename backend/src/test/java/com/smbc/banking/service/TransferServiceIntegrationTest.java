package com.smbc.banking.service;

import com.smbc.banking.dto.request.TransferRequest;
import com.smbc.banking.entity.Account;
import com.smbc.banking.entity.User;
import com.smbc.banking.enums.AccountStatus;
import com.smbc.banking.enums.AccountType;
import com.smbc.banking.exception.InsufficientBalanceException;
import com.smbc.banking.repository.AccountRepository;
import com.smbc.banking.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Integration test dengan H2 in-memory (profile=local).
 * Membuktikan transfer atomic & balance konsisten.
 *
 * NOTE: OTP dilewat untuk test — OtpService pakai in-memory map,
 * jadi kita panggil generateAndSend dulu sebelum execute.
 */
@SpringBootTest
@ActiveProfiles("local")
class TransferServiceIntegrationTest {

    @Autowired UserRepository userRepository;
    @Autowired AccountRepository accountRepository;
    @Autowired TransferService transferService;
    @Autowired OtpService otpService;
    @Autowired PasswordEncoder passwordEncoder;

    @Test
    void transfer_should_move_money_atomically() {
        var sender = seedUserWithAccount("carol@smbc.test", "+628333333333", "8003333333333", "1000000");
        var receiver = seedUserWithAccount("dave@smbc.test", "+628444444444", "8004444444444", "0");

        String idem = UUID.randomUUID().toString();
        // Trigger OTP (langsung ambil dari map via reflection alt: extend OtpService)
        otpService.generateAndSend(sender.getPhoneNumber(), idem);

        TransferRequest req = TransferRequest.builder()
                .fromAccountNumber("8003333333333")
                .toAccountNumber("8004444444444")
                .amount(new BigDecimal("250000.0000"))
                .description("test")
                .idempotencyKey(idem)
                .otp(peekOtp(sender.getPhoneNumber(), idem))
                .build();

        var resp = transferService.execute(sender.getEmail(), "127.0.0.1", req);
        assertThat(resp.getAmount()).isEqualByComparingTo("250000.0000");

        var senderReloaded = accountRepository.findByAccountNumber("8003333333333").orElseThrow();
        var receiverReloaded = accountRepository.findByAccountNumber("8004444444444").orElseThrow();
        assertThat(senderReloaded.getBalance()).isEqualByComparingTo("750000.0000");
        assertThat(receiverReloaded.getBalance()).isEqualByComparingTo("250000.0000");
    }

    @Test
    void transfer_should_reject_when_insufficient_balance() {
        var sender = seedUserWithAccount("eve@smbc.test", "+628555555555", "8005555555555", "100");
        var receiver = seedUserWithAccount("frank@smbc.test", "+628666666666", "8006666666666", "0");

        String idem = UUID.randomUUID().toString();
        otpService.generateAndSend(sender.getPhoneNumber(), idem);

        TransferRequest req = TransferRequest.builder()
                .fromAccountNumber("8005555555555")
                .toAccountNumber("8006666666666")
                .amount(new BigDecimal("500"))
                .idempotencyKey(idem)
                .otp(peekOtp(sender.getPhoneNumber(), idem))
                .build();

        assertThatThrownBy(() -> transferService.execute(sender.getEmail(), "127.0.0.1", req))
                .isInstanceOf(InsufficientBalanceException.class);

        var senderReloaded = accountRepository.findByAccountNumber("8005555555555").orElseThrow();
        assertThat(senderReloaded.getBalance()).isEqualByComparingTo("100");
    }

    // --- helpers ---

    private User seedUserWithAccount(String email, String phone, String accountNo, String balance) {
        User u = userRepository.save(User.builder()
                .fullName(email)
                .email(email)
                .phoneNumber(phone)
                .passwordHash(passwordEncoder.encode("password123"))
                .role(User.Role.CUSTOMER)
                .active(true)
                .build());
        accountRepository.save(Account.builder()
                .accountNumber(accountNo)
                .user(u)
                .accountType(AccountType.SAVINGS)
                .status(AccountStatus.ACTIVE)
                .balance(new BigDecimal(balance))
                .currency("IDR")
                .build());
        return u;
    }

    /**
     * Test helper: baca OTP dari service (di production tidak ada method ini).
     * Untuk demo kita buat OtpService expose method internal jika diperlukan.
     * Trik: generateAndSend → OTP tersimpan di map, kita baca via reflection sederhana.
     */
    private String peekOtp(String phone, String idem) {
        try {
            var field = OtpService.class.getDeclaredField("store");
            field.setAccessible(true);
            @SuppressWarnings("unchecked")
            var map = (java.util.Map<String, Object>) field.get(otpService);
            Object entry = map.get(phone + ":" + idem);
            var otpField = entry.getClass().getDeclaredField("otp");
            otpField.setAccessible(true);
            return (String) otpField.get(entry);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
