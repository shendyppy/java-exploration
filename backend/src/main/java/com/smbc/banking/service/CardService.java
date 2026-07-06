package com.smbc.banking.service;

import com.smbc.banking.dto.response.CardResponse;
import com.smbc.banking.entity.User;
import com.smbc.banking.exception.ResourceNotFoundException;
import com.smbc.banking.repository.CardRepository;
import com.smbc.banking.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CardService {

    private final CardRepository cardRepository;
    private final UserRepository userRepository;

    /** Daftar kartu milik user yang sedang login. */
    @Transactional(readOnly = true)
    public List<CardResponse> listMyCards(String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User tidak ditemukan"));
        return cardRepository.findByAccount_User_IdOrderByIdAsc(user.getId()).stream()
                .map(CardResponse::from)
                .toList();
    }
}
