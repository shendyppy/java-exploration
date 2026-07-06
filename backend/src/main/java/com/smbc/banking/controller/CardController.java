package com.smbc.banking.controller;

import com.smbc.banking.dto.response.ApiResponse;
import com.smbc.banking.dto.response.CardResponse;
import com.smbc.banking.service.CardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/cards")
@RequiredArgsConstructor
public class CardController {

    private final CardService cardService;

    /** GET /api/cards/me — kartu milik user yang login. */
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<List<CardResponse>>> myCards(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(ApiResponse.ok(cardService.listMyCards(email)));
    }
}
