package com.smbc.banking.controller;

import com.smbc.banking.dto.request.CardStatusRequest;
import com.smbc.banking.dto.request.CardLimitRequest;
import com.smbc.banking.dto.response.ApiResponse;
import com.smbc.banking.dto.response.CardResponse;
import com.smbc.banking.dto.response.CardRevealResponse;
import com.smbc.banking.service.CardService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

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

    /** GET /api/cards/{id}/reveal — nomor kartu penuh + CVV (di-generate, tak disimpan). */
    @GetMapping("/{id}/reveal")
    public ResponseEntity<ApiResponse<CardRevealResponse>> reveal(
            @AuthenticationPrincipal String email, @PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(cardService.reveal(email, id)));
    }

    /** PATCH /api/cards/{id}/status — bekukan/aktifkan kartu. */
    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<CardResponse>> setStatus(
            @AuthenticationPrincipal String email, @PathVariable Long id,
            @Valid @RequestBody CardStatusRequest req) {
        return ResponseEntity.ok(ApiResponse.ok(
                cardService.setBlocked(email, id, req.getBlocked()),
                req.getBlocked() ? "Kartu dibekukan" : "Kartu diaktifkan"));
    }

    /** PATCH /api/cards/{id}/limit — ubah limit transaksi harian kartu. */
    @PatchMapping("/{id}/limit")
    public ResponseEntity<ApiResponse<CardResponse>> setLimit(
            @AuthenticationPrincipal String email, @PathVariable Long id,
            @Valid @RequestBody CardLimitRequest req) {
        return ResponseEntity.ok(ApiResponse.ok(
                cardService.setDailyLimit(email, id, req.getDailyLimit()),
                "Limit harian diperbarui"));
    }
}
