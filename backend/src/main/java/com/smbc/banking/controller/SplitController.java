package com.smbc.banking.controller;

import com.smbc.banking.dto.request.CreateSplitRequest;
import com.smbc.banking.dto.response.ApiResponse;
import com.smbc.banking.dto.response.SplitBillResponse;
import com.smbc.banking.service.SplitService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/splits")
@RequiredArgsConstructor
public class SplitController {

    private final SplitService splitService;

    /** POST /api/splits — buat patungan baru. */
    @PostMapping
    public ResponseEntity<ApiResponse<SplitBillResponse>> create(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody CreateSplitRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(splitService.create(email, req), "Permintaan patungan terkirim"));
    }

    /** GET /api/splits/me — daftar patungan milik user. */
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<List<SplitBillResponse>>> mine(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(ApiResponse.ok(splitService.listMine(email)));
    }

    /** POST /api/splits/{id}/mark-paid — tandai satu peserta sudah bayar. */
    @PostMapping("/{id}/mark-paid")
    public ResponseEntity<ApiResponse<SplitBillResponse>> markPaid(
            @AuthenticationPrincipal String email,
            @PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(splitService.markPaid(email, id), "Ditandai lunas"));
    }
}
