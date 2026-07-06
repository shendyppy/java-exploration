package com.smbc.banking.controller;

import com.smbc.banking.dto.request.UpdateProfileRequest;
import com.smbc.banking.dto.response.ApiResponse;
import com.smbc.banking.dto.response.AuthResponse;
import com.smbc.banking.dto.response.UserResponse;
import com.smbc.banking.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * Endpoints profil user. Sengaja dipisah dari /api/auth/** (yang permitAll) supaya
 * /api/users/** jatuh ke .anyRequest().authenticated() → wajib token valid.
 */
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final AuthService authService;

    /** GET /api/users/me — profil user yang login. */
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserResponse>> me(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(ApiResponse.ok(authService.me(email)));
    }

    /** PUT /api/users/me — update profil; token di-rotate (email claim bisa berubah). */
    @PutMapping("/me")
    public ResponseEntity<ApiResponse<AuthResponse>> update(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody UpdateProfileRequest req) {
        return ResponseEntity.ok(ApiResponse.ok(authService.updateProfile(email, req), "Profil diperbarui"));
    }
}
