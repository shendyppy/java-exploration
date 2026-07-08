package com.smbc.banking.service;

import com.smbc.banking.dto.request.LoginRequest;
import com.smbc.banking.dto.request.OpenAccountRequest;
import com.smbc.banking.dto.request.RegisterRequest;
import com.smbc.banking.dto.request.UpdateProfileRequest;
import com.smbc.banking.dto.response.AuthResponse;
import com.smbc.banking.dto.response.UserResponse;
import com.smbc.banking.entity.User;
import com.smbc.banking.enums.AccountCategory;
import com.smbc.banking.enums.AccountType;
import com.smbc.banking.enums.NotificationCategory;
import com.smbc.banking.exception.BusinessException;
import com.smbc.banking.repository.UserRepository;
import com.smbc.banking.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final NotificationService notificationService;
    private final AccountService accountService;

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (userRepository.existsByEmail(req.getEmail())) {
            throw new BusinessException("Email sudah terdaftar", HttpStatus.CONFLICT);
        }
        if (userRepository.existsByPhoneNumber(req.getPhoneNumber())) {
            throw new BusinessException("Nomor telepon sudah terdaftar", HttpStatus.CONFLICT);
        }

        User user = User.builder()
                .fullName(req.getFullName())
                .email(req.getEmail())
                .phoneNumber(req.getPhoneNumber())
                .passwordHash(passwordEncoder.encode(req.getPassword()))
                .identityNumber(req.getIdentityNumber())
                .role(User.Role.CUSTOMER)
                .active(true)
                .build();

        User saved = userRepository.save(user);
        // Rekening utama (MAIN) dibuat sekali otomatis per user → "rekening tetap 1".
        // Pocket dibuat terpisah lewat POST /api/accounts (alur konfirmasi + nama).
        accountService.openAccount(saved.getEmail(), OpenAccountRequest.builder()
                .accountType(AccountType.SAVINGS)
                .category(AccountCategory.MAIN)
                .currency("IDR")
                .build());
        AuthResponse resp = buildAuthResponse(saved);
        notificationService.notify(saved.getId(), NotificationCategory.WELCOME,
                "Selamat datang di Nabunk",
                "Akun Anda siap digunakan. Mulai dengan transfer pertama Anda!", null);
        return resp;
    }

    @Transactional
    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByEmail(req.getEmail())
                .orElseThrow(() -> new BusinessException("Email atau password salah", HttpStatus.UNAUTHORIZED));

        if (!passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            // Pesan sengaja generic → jangan bocorkan "email ada / tidak".
            throw new BusinessException("Email atau password salah", HttpStatus.UNAUTHORIZED);
        }

        if (Boolean.FALSE.equals(user.getActive())) {
            throw new BusinessException("Akun tidak aktif", HttpStatus.FORBIDDEN);
        }

        AuthResponse resp = buildAuthResponse(user);
        // Notifikasi security: read-write txn (bukan readOnly) karena menulis notifikasi.
        notificationService.notify(user.getId(), NotificationCategory.SECURITY,
                "Login berhasil", "Selamat datang kembali, " + firstName(user.getFullName()) + ".", null);
        return resp;
    }

    @Transactional(readOnly = true)
    public UserResponse me(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BusinessException("User tidak ditemukan", HttpStatus.NOT_FOUND));
        return UserResponse.from(user);
    }

    /**
     * Update profil (nama/email/telepon). Email & telepon dicek keunikan kecuali diri sendiri.
     * Mengembalikan AuthResponse baru karena email bisa berubah → claim email di JWT lama jadi
     * usang, jadi token di-rotate (FE simpan token baru). Password/role/identityNumber tidak diubah.
     */
    @Transactional
    public AuthResponse updateProfile(String currentEmail, UpdateProfileRequest req) {
        User user = userRepository.findByEmail(currentEmail)
                .orElseThrow(() -> new BusinessException("User tidak ditemukan", HttpStatus.NOT_FOUND));

        userRepository.findByEmailAndIdNot(req.getEmail(), user.getId()).ifPresent(u -> {
            throw new BusinessException("Email sudah dipakai user lain", HttpStatus.CONFLICT);
        });
        userRepository.findByPhoneNumberAndIdNot(req.getPhoneNumber(), user.getId()).ifPresent(u -> {
            throw new BusinessException("Nomor telepon sudah dipakai user lain", HttpStatus.CONFLICT);
        });

        user.setFullName(req.getFullName());
        user.setEmail(req.getEmail());
        user.setPhoneNumber(req.getPhoneNumber());
        return buildAuthResponse(userRepository.save(user));
    }

    private static String firstName(String fullName) {
        if (fullName == null || fullName.isBlank()) return "";
        return fullName.trim().split("\\s+")[0];
    }

    private AuthResponse buildAuthResponse(User user) {
        String access = tokenProvider.generateAccessToken(user.getId(), user.getEmail(), user.getRole().name());
        String refresh = tokenProvider.generateRefreshToken(user.getId(), user.getEmail());
        return AuthResponse.builder()
                .accessToken(access)
                .refreshToken(refresh)
                .tokenType("Bearer")
                .expiresIn(tokenProvider.getAccessExpirationMs())
                .user(UserResponse.from(user))
                .build();
    }
}
