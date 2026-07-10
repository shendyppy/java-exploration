package com.smbc.banking.service;

import com.smbc.banking.dto.request.CreateSplitRequest;
import com.smbc.banking.dto.response.SplitBillResponse;
import com.smbc.banking.entity.SplitBill;
import com.smbc.banking.entity.User;
import com.smbc.banking.exception.BusinessException;
import com.smbc.banking.exception.ResourceNotFoundException;
import com.smbc.banking.repository.SplitBillRepository;
import com.smbc.banking.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/**
 * Patungan (Split Bill). Menyimpan ringkasan patungan; "tandai lunas" menaikkan
 * paidCount manual (tak ada penagihan real karena kontak = demo).
 */
@Service
@RequiredArgsConstructor
public class SplitService {

    private final SplitBillRepository splitBillRepository;
    private final UserRepository userRepository;

    @Transactional
    public SplitBillResponse create(String userEmail, CreateSplitRequest req) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        // Per orang dibulatkan ke atas (rupiah utuh) — konsisten dgn tampilan FE.
        BigDecimal perPerson = req.getTotalAmount()
                .divide(BigDecimal.valueOf(req.getParticipantCount()), 0, RoundingMode.CEILING);
        SplitBill saved = splitBillRepository.save(SplitBill.builder()
                .user(user).name(req.getName().trim())
                .totalAmount(req.getTotalAmount())
                .participantCount(req.getParticipantCount())
                .perPerson(perPerson)
                .paidCount(1)
                .build());
        return SplitBillResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<SplitBillResponse> listMine(String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        return splitBillRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(SplitBillResponse::from).toList();
    }

    @Transactional
    public SplitBillResponse markPaid(String userEmail, Long id) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        SplitBill s = splitBillRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Patungan tidak ditemukan"));
        if (s.getPaidCount() >= s.getParticipantCount()) {
            throw new BusinessException("Semua peserta sudah bayar", HttpStatus.CONFLICT);
        }
        s.setPaidCount(s.getPaidCount() + 1);
        return SplitBillResponse.from(s);
    }
}
