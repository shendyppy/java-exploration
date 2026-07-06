package com.smbc.banking.controller;

import com.smbc.banking.dto.request.TransferRequest;
import com.smbc.banking.dto.response.ApiResponse;
import com.smbc.banking.dto.response.TransactionResponse;
import com.smbc.banking.service.TransferService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/transfers")
@RequiredArgsConstructor
public class TransferController {

    private final TransferService transferService;

    /**
     * Step 1: request OTP untuk transfer.
     * POST /api/transfers/otp
     */
    @PostMapping("/otp")
    public ResponseEntity<ApiResponse<String>> requestOtp(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody TransferRequest req) {
        // devOtp != null hanya di mode dev (app.otp.expose-in-response=true).
        // Di production selalu null → OTP hanya sampai lewat SMS.
        String devOtp = transferService.requestOtp(email, req);
        String message = devOtp != null
                ? "OTP (mode dev) — gunakan kode ini"
                : "OTP sudah dikirim ke nomor terdaftar";
        return ResponseEntity.ok(ApiResponse.ok(devOtp, message));
    }

    /**
     * Step 2: execute transfer dengan OTP.
     * POST /api/transfers
     */
    @PostMapping
    public ResponseEntity<ApiResponse<TransactionResponse>> execute(
            @AuthenticationPrincipal String email,
            HttpServletRequest http,
            @Valid @RequestBody TransferRequest req) {
        String ip = resolveIp(http);
        TransactionResponse resp = transferService.execute(email, ip, req);
        return ResponseEntity.ok(ApiResponse.ok(resp, "Transfer berhasil"));
    }

    private String resolveIp(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) return xff.split(",")[0].trim();
        return req.getRemoteAddr();
    }
}
