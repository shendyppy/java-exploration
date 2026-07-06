package com.smbc.banking.dto.request;

import jakarta.validation.constraints.*;
import lombok.*;

/**
 * Bean Validation (JSR-380) — annotation-driven validation.
 * Dipakai oleh Spring dengan @Valid di controller.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RegisterRequest {

    @NotBlank(message = "Nama tidak boleh kosong")
    @Size(min = 3, max = 100)
    private String fullName;

    @NotBlank
    @Email(message = "Format email tidak valid")
    private String email;

    @NotBlank
    @Pattern(regexp = "^\\+?[0-9]{10,15}$", message = "Nomor telepon tidak valid")
    private String phoneNumber;

    @NotBlank
    @Size(min = 8, max = 100, message = "Password minimal 8 karakter")
    private String password;

    @Size(min = 16, max = 16, message = "NIK harus 16 digit")
    private String identityNumber;
}
