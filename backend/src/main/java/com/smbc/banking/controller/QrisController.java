package com.smbc.banking.controller;

import com.smbc.banking.dto.request.QrisPayRequest;
import com.smbc.banking.dto.response.ApiResponse;
import com.smbc.banking.dto.response.QrisInquiryResponse;
import com.smbc.banking.dto.response.TransactionResponse;
import com.smbc.banking.service.QrisService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * QRIS: baca QR (inquiry) lalu bayar. Tanpa OTP (pembayaran instan).
 */
@RestController
@RequestMapping("/api/qris")
@RequiredArgsConstructor
public class QrisController {

    private final QrisService qrisService;

    /** POST /api/qris/inquiry — resolve merchant/penerima dari payload QR. */
    @PostMapping("/inquiry")
    public ResponseEntity<ApiResponse<QrisInquiryResponse>> inquiry(@RequestBody InquiryBody body) {
        return ResponseEntity.ok(ApiResponse.ok(qrisService.inquiry(body.payload())));
    }

    /** POST /api/qris/pay — eksekusi pembayaran QRIS. */
    @PostMapping("/pay")
    public ResponseEntity<ApiResponse<TransactionResponse>> pay(
            @AuthenticationPrincipal String email,
            HttpServletRequest http,
            @Valid @RequestBody QrisPayRequest req) {
        TransactionResponse resp = qrisService.pay(email, resolveIp(http), req);
        return ResponseEntity.ok(ApiResponse.ok(resp, "Pembayaran QRIS berhasil"));
    }

    public record InquiryBody(String payload) {}

    private String resolveIp(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) return xff.split(",")[0].trim();
        return req.getRemoteAddr();
    }
}
