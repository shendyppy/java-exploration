package com.smbc.banking.dto.request;

import jakarta.validation.constraints.*;
import lombok.*;

/**
 * Body PUT /api/users/me. Hanya fullName/email/phoneNumber yang boleh diubah
 * lewat sini — password lewat endpoint sendiri, role/identityNumber tidak diekspos.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateProfileRequest {

    @NotBlank(message = "Nama tidak boleh kosong")
    @Size(min = 3, max = 100)
    private String fullName;

    @NotBlank
    @Email(message = "Format email tidak valid")
    private String email;

    @NotBlank
    @Pattern(regexp = "^\\+?[0-9]{10,15}$", message = "Nomor telepon tidak valid")
    private String phoneNumber;
}
