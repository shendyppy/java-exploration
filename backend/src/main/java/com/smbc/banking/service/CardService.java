package com.smbc.banking.service;

import com.smbc.banking.dto.response.CardResponse;
import com.smbc.banking.dto.response.CardRevealResponse;
import com.smbc.banking.entity.Card;
import com.smbc.banking.entity.User;
import com.smbc.banking.enums.CardStatus;
import com.smbc.banking.exception.ResourceNotFoundException;
import com.smbc.banking.repository.CardRepository;
import com.smbc.banking.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CardService {

    private final CardRepository cardRepository;
    private final UserRepository userRepository;
    private final CardLimitService cardLimitService;

    /** Daftar kartu milik user yang sedang login, beserta limit & pemakaian harian. */
    @Transactional(readOnly = true)
    public List<CardResponse> listMyCards(String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        return cardRepository.findByAccount_User_IdOrderByIdAsc(user.getId()).stream()
                .map(c -> CardResponse.from(c, cardLimitService.dailySpent(c.getAccount())))
                .toList();
    }

    private Card ownedCard(String userEmail, Long cardId) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        return cardRepository.findByIdAndAccount_User_Id(cardId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Kartu tidak ditemukan"));
    }

    /**
     * Reveal nomor kartu penuh + CVV. Nilai DI-GENERATE deterministik dari data kartu
     * (binPrefix + 8 digit tengah turunan dari id/last4 + last4, dan CVV) — TIDAK disimpan
     * di DB. Angka konsisten tiap reveal tapi PAN utuh tak pernah persist (prinsip PCI).
     */
    @Transactional(readOnly = true)
    public CardRevealResponse reveal(String userEmail, Long cardId) {
        Card c = ownedCard(userEmail, cardId);
        long seed = Math.abs((c.getId() * 2654435761L) ^ Long.parseLong(c.getLast4()));
        String mid = String.format("%08d", seed % 100_000_000L);       // 8 digit tengah
        String cvv = String.format("%03d", (int) (seed % 1000));        // 3 digit CVV
        String number = c.getBinPrefix() + " " + mid.substring(0, 4) + " " + mid.substring(4) + " " + c.getLast4();
        return CardRevealResponse.builder().number(number).cvv(cvv).build();
    }

    /** Bekukan (BLOCKED) / aktifkan (ACTIVE) kartu. */
    @Transactional
    public CardResponse setBlocked(String userEmail, Long cardId, boolean blocked) {
        Card c = ownedCard(userEmail, cardId);
        c.setStatus(blocked ? CardStatus.BLOCKED : CardStatus.ACTIVE);
        return CardResponse.from(c);
    }

    /**
     * Ubah limit transaksi harian kartu. Persisten → memengaruhi enforcement
     * {@code CardLimitService.enforce} untuk SEMUA uang keluar rekening tertaut.
     * Balikkan response berisi limit baru + pemakaian hari ini (untuk feedback FE).
     */
    @Transactional
    public CardResponse setDailyLimit(String userEmail, Long cardId, BigDecimal dailyLimit) {
        Card c = ownedCard(userEmail, cardId);
        c.setDailyLimit(dailyLimit);
        return CardResponse.from(c, cardLimitService.dailySpent(c.getAccount()));
    }
}
