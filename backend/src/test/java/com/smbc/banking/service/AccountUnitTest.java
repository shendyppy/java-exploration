package com.smbc.banking.service;

import com.smbc.banking.entity.Account;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit test murni — TIDAK butuh Spring context.
 * Cepat, dan cocok untuk logic domain / kalkulasi uang.
 */
class AccountUnitTest {

    @Test
    void debit_should_subtract_using_bigdecimal() {
        Account a = Account.builder().balance(new BigDecimal("100.0000")).build();
        a.debit(new BigDecimal("30.5000"));
        assertThat(a.getBalance()).isEqualByComparingTo("69.5000");
    }

    @Test
    void canDebit_should_reject_when_balance_lt_amount() {
        Account a = Account.builder()
                .status(com.smbc.banking.enums.AccountStatus.ACTIVE)
                .balance(new BigDecimal("10.0000"))
                .build();
        assertThat(a.canDebit(new BigDecimal("11"))).isFalse();
        assertThat(a.canDebit(new BigDecimal("10"))).isTrue();
    }
}
