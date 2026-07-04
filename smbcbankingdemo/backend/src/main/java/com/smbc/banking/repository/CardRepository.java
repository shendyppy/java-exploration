package com.smbc.banking.repository;

import com.smbc.banking.entity.Card;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CardRepository extends JpaRepository<Card, Long> {

    /** Semua kartu milik user (lewat rekening yang tertaut). */
    List<Card> findByAccount_User_IdOrderByIdAsc(Long userId);
}
