package com.smbc.banking.repository;

import com.smbc.banking.entity.Deposit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DepositRepository extends JpaRepository<Deposit, Long> {
    List<Deposit> findByUserIdOrderByCreatedAtDesc(Long userId);
}
