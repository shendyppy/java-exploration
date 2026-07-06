package com.smbc.banking.entity;

import jakarta.persistence.*;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

/**
 * Nasabah bank. Satu User bisa punya banyak Account (Saving, Giro, dll).
 *
 * Kenapa tabelnya "users" bukan "user"? Karena "user" itu reserved word di beberapa DB (Postgres, MSSQL).
 */
@Entity
@Table(name = "users", indexes = {
        @Index(name = "idx_users_email", columnList = "email", unique = true),
        @Index(name = "idx_users_phone", columnList = "phone_number", unique = true)
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User extends BaseEntity {

    @Column(nullable = false, length = 100)
    private String fullName;

    @Column(nullable = false, unique = true, length = 150)
    private String email;

    @Column(name = "phone_number", nullable = false, unique = true, length = 20)
    private String phoneNumber;

    /**
     * BCrypt hash — TIDAK PERNAH simpan plain password.
     */
    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    /**
     * KYC identifier (NIK KTP di Indonesia).
     */
    @Column(name = "identity_number", length = 20)
    private String identityNumber;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private Role role = Role.CUSTOMER;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean active = true;

    /**
     * One-to-Many: satu User punya banyak Account.
     * mappedBy = "user" artinya kolom FK ada di sisi Account.user
     * cascade PERSIST + MERGE agar simpan/update User ikut ke Account (JANGAN pakai REMOVE utk User→Account, bahaya).
     * fetch LAZY: jangan load semua account tiap ambil user (avoid N+1).
     */
    @OneToMany(mappedBy = "user", fetch = FetchType.LAZY, cascade = {CascadeType.PERSIST, CascadeType.MERGE})
    @Builder.Default
    private List<Account> accounts = new ArrayList<>();

    public enum Role {
        CUSTOMER, TELLER, ADMIN
    }
}
