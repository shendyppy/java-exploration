package com.smbc.banking.controller;

import com.smbc.banking.dto.request.OpenDepositRequest;
import com.smbc.banking.dto.response.ApiResponse;
import com.smbc.banking.dto.response.DepositResponse;
import com.smbc.banking.service.DepositService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/deposits")
@RequiredArgsConstructor
public class DepositController {

    private final DepositService depositService;

    /** GET /api/deposits/rates — suku bunga p.a. per tenor. */
    @GetMapping("/rates")
    public ResponseEntity<ApiResponse<Map<Integer, BigDecimal>>> rates() {
        return ResponseEntity.ok(ApiResponse.ok(depositService.rates()));
    }

    /** GET /api/deposits/me — deposito milik user yang login. */
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<List<DepositResponse>>> mine(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(ApiResponse.ok(depositService.listMine(email)));
    }

    /** POST /api/deposits — buka deposito baru. */
    @PostMapping
    public ResponseEntity<ApiResponse<DepositResponse>> open(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody OpenDepositRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(depositService.openDeposit(email, req), "Deposito berhasil dibuka"));
    }
}
