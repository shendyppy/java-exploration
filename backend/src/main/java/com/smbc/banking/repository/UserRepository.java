package com.smbc.banking.repository;

import com.smbc.banking.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * Spring Data JPA otomatis bikin implementasi CRUD dari interface ini.
 * Findmethod-name convention: findByEmail → SELECT * FROM users WHERE email = ?
 *
 * Kalau ditanya interviewer:
 *   "Kenapa gak perlu implement class?" → Spring Data JPA generate proxy runtime
 *   berdasarkan nama method (Query Method Derivation).
 */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByPhoneNumber(String phoneNumber);

    boolean existsByEmail(String email);

    boolean existsByPhoneNumber(String phoneNumber);

    /** Cari pemilik email/telepon tertentu KECUALI user dengan id ini — untuk cek uniqueness saat update profil. */
    Optional<User> findByEmailAndIdNot(String email, Long id);

    Optional<User> findByPhoneNumberAndIdNot(String phoneNumber, Long id);
}
