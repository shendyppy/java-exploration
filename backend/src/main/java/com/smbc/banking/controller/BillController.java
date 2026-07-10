package com.smbc.banking.controller;

import com.smbc.banking.dto.request.BillInquiryRequest;
import com.smbc.banking.dto.response.ApiResponse;
import com.smbc.banking.dto.response.BillInquiryResponse;
import com.smbc.banking.dto.response.BillPaymentResponse;
import com.smbc.banking.dto.response.BillerResponse;
import com.smbc.banking.service.BillService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/bills")
@RequiredArgsConstructor
public class BillController {

    private final BillService billService;

    /** GET /api/bills/billers — katalog biller. */
    @GetMapping("/billers")
    public ResponseEntity<ApiResponse<List<BillerResponse>>> billers() {
        return ResponseEntity.ok(ApiResponse.ok(billService.billers()));
    }

    /** POST /api/bills/inquiry — cek tagihan. */
    @PostMapping("/inquiry")
    public ResponseEntity<ApiResponse<BillInquiryResponse>> inquiry(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody BillInquiryRequest req) {
        return ResponseEntity.ok(ApiResponse.ok(billService.inquiry(email, req)));
    }

    /** POST /api/bills/pay — bayar tagihan (potong Rekening Utama). */
    @PostMapping("/pay")
    public ResponseEntity<ApiResponse<BillPaymentResponse>> pay(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody BillInquiryRequest req) {
        return ResponseEntity.ok(ApiResponse.ok(billService.pay(email, req), "Tagihan lunas"));
    }

    /** GET /api/bills/me — riwayat pembayaran tagihan. */
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<List<BillPaymentResponse>>> history(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(ApiResponse.ok(billService.history(email)));
    }
}
