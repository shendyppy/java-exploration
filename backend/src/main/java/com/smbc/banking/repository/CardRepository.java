package com.smbc.banking.repository;

import com.smbc.banking.entity.Card;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CardRepository extends JpaRepository<Card, Long> {

    /** Semua kartu milik user (lewat rekening yang tertaut). */
    List<Card> findByAccount_User_IdOrderByIdAsc(Long userId);

    /** Satu kartu milik user tertentu — untuk owner-check reveal/freeze. */
    Optional<Card> findByIdAndAccount_User_Id(Long id, Long userId);

    /**
     * Kartu yang tertaut ke sebuah rekening. Dipakai {@code CardLimitService}
     * untuk menemukan limit yang berlaku saat ada uang keluar dari rekening.
     * Rekening utama umumnya punya satu kartu; pocket tak punya kartu (→ empty).
     */
    Optional<Card> findByAccount_Id(Long accountId);
}
