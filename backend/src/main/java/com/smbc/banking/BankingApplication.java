package com.smbc.banking;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

/**
 * Entry point aplikasi Spring Boot.
 *
 * @SpringBootApplication = kombinasi tiga annotation:
 *   - @Configuration      : class ini boleh mendefinisikan Spring beans (@Bean)
 *   - @EnableAutoConfiguration : Spring auto-configure berdasarkan classpath
 *   - @ComponentScan      : scan sub-package cari @Component/@Service/@Repository/@Controller
 *
 * @EnableAsync agar @Async (misal kirim OTP via Twilio) jalan di thread terpisah.
 */
@SpringBootApplication
@EnableAsync
public class BankingApplication {

    public static void main(String[] args) {
        SpringApplication.run(BankingApplication.class, args);
    }
}
