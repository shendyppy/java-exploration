package com.smbc.banking.repository;

import com.smbc.banking.entity.SplitBill;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SplitBillRepository extends JpaRepository<SplitBill, Long> {
    List<SplitBill> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<SplitBill> findByIdAndUserId(Long id, Long userId);
}
