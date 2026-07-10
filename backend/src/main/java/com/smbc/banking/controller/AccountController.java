package com.smbc.banking.controller;

import com.smbc.banking.dto.request.OpenAccountRequest;
import com.smbc.banking.dto.response.AccountInquiryResponse;
import com.smbc.banking.dto.response.AccountResponse;
import com.smbc.banking.dto.response.ApiResponse;
import com.smbc.banking.dto.response.CategorySpendResponse;
import com.smbc.banking.dto.response.MonthlySummaryResponse;
import com.smbc.banking.dto.response.SpendingPointResponse;
import com.smbc.banking.dto.response.TransactionResponse;
import com.smbc.banking.dto.response.TransferRecipientResponse;
import com.smbc.banking.enums.SpendingCategory;
import com.smbc.banking.service.AccountService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/accounts")
@RequiredArgsConstructor
public class AccountController {

    private final AccountService accountService;

    /**
     * @AuthenticationPrincipal ambil "principal" dari SecurityContext.
     * Dalam kasus kita = email (string), karena filter set token pakai email sebagai principal.
     */
    @PostMapping
    public ResponseEntity<ApiResponse<AccountResponse>> open(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody OpenAccountRequest req) {
        AccountResponse resp = accountService.openAccount(email, req);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(resp, "Rekening dibuat"));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<List<AccountResponse>>> myAccounts(
            @AuthenticationPrincipal String email) {
        return ResponseEntity.ok(ApiResponse.ok(accountService.listMyAccounts(email)));
    }

    @GetMapping("/{accountNumber}")
    public ResponseEntity<ApiResponse<AccountResponse>> detail(@PathVariable String accountNumber) {
        return ResponseEntity.ok(ApiResponse.ok(accountService.getByNumber(accountNumber)));
    }

    /**
     * Inquiry / name-checking rekening tujuan (tanpa saldo). Dipakai FE untuk
     * memverifikasi penerima sebelum melanjutkan transfer.
     * GET /api/accounts/{accountNumber}/inquiry
     */
    @GetMapping("/{accountNumber}/inquiry")
    public ResponseEntity<ApiResponse<AccountInquiryResponse>> inquiry(@PathVariable String accountNumber) {
        return ResponseEntity.ok(ApiResponse.ok(accountService.inquire(accountNumber)));
    }

    /**
     * Mutasi rekening. Opsional filter {@code type} = ALL | IN | OUT.
     * FE menambah data via tombol "Muat lebih banyak" (menaikkan page).
     */
    /**
     * Mutasi rekening. Opsional filter {@code type} = ALL | IN | OUT, {@code category}
     * (mis. FOOD — dipakai drill-down Insights), dan rentang tanggal {@code from}/{@code to}
     * = YYYY-MM-DD (inklusif). FE menambah data via "Muat lebih banyak".
     */
    @GetMapping("/{accountNumber}/transactions")
    public ResponseEntity<ApiResponse<Page<TransactionResponse>>> transactions(
            @PathVariable String accountNumber,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.ok(
                accountService.listTransactions(accountNumber, page, size, type, parseCategory(category), from, to)));
    }

    /** Parse nama kategori ke enum; tak dikenal/kosong → null (tanpa filter). */
    private static SpendingCategory parseCategory(String category) {
        if (category == null || category.isBlank()) return null;
        try {
            return SpendingCategory.valueOf(category.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /**
     * Penerima transfer terbaru user (daftar "Terakhir ditransfer" di halaman Transfer).
     * GET /api/accounts/me/transfer-recipients
     */
    @GetMapping("/me/transfer-recipients")
    public ResponseEntity<ApiResponse<List<TransferRecipientResponse>>> transferRecipients(
            @AuthenticationPrincipal String email) {
        return ResponseEntity.ok(ApiResponse.ok(accountService.recentRecipients(email)));
    }

    /** Arus pengeluaran per bulan (grafik). GET /api/accounts/{no}/spending?months=6 */
    @GetMapping("/{accountNumber}/spending")
    public ResponseEntity<ApiResponse<List<SpendingPointResponse>>> spending(
            @PathVariable String accountNumber,
            @RequestParam(defaultValue = "6") int months) {
        return ResponseEntity.ok(ApiResponse.ok(accountService.monthlySpending(accountNumber, months)));
    }

    /** Ringkasan Masuk vs Keluar sebulan. GET /api/accounts/{no}/summary?month=YYYY-MM */
    @GetMapping("/{accountNumber}/summary")
    public ResponseEntity<ApiResponse<MonthlySummaryResponse>> summary(
            @PathVariable String accountNumber,
            @RequestParam(required = false) String month) {
        return ResponseEntity.ok(ApiResponse.ok(accountService.monthlySummary(accountNumber, month)));
    }

    /** Pengeluaran per kategori sebulan (Insights). GET /api/accounts/{no}/spending-by-category?month=YYYY-MM */
    @GetMapping("/{accountNumber}/spending-by-category")
    public ResponseEntity<ApiResponse<List<CategorySpendResponse>>> spendingByCategory(
            @PathVariable String accountNumber,
            @RequestParam(required = false) String month) {
        return ResponseEntity.ok(ApiResponse.ok(accountService.spendingByCategory(accountNumber, month)));
    }

    /** Top-up pocket dari Rekening Utama. POST /api/accounts/{pocketNumber}/topup body {amount} */
    @PostMapping("/{accountNumber}/topup")
    public ResponseEntity<ApiResponse<AccountResponse>> topup(
            @AuthenticationPrincipal String email,
            @PathVariable String accountNumber,
            @Valid @RequestBody com.smbc.banking.dto.request.PocketMoveRequest req) {
        return ResponseEntity.ok(ApiResponse.ok(accountService.topUpPocket(email, accountNumber, req.getAmount()), "Top up berhasil"));
    }

    /** Tarik pocket ke Rekening Utama. POST /api/accounts/{pocketNumber}/withdraw body {amount} */
    @PostMapping("/{accountNumber}/withdraw")
    public ResponseEntity<ApiResponse<AccountResponse>> withdraw(
            @AuthenticationPrincipal String email,
            @PathVariable String accountNumber,
            @Valid @RequestBody com.smbc.banking.dto.request.PocketMoveRequest req) {
        return ResponseEntity.ok(ApiResponse.ok(accountService.withdrawPocket(email, accountNumber, req.getAmount()), "Penarikan berhasil"));
    }
}
