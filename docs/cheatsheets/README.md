# Cheatsheets — Java + Spring Boot + IntelliJ IDEA

Catatan belajar Shendy. Semua contoh diambil dari kode project **SMBC Banking** ini sendiri (folder `backend/`), bukan teori muluk-muluk. Tujuannya: setiap kali kamu lupa, balik sini.

## Daftar

| File | Isi | Kapan dibaca |
|---|---|---|
| **[intellij-idea.md](./intellij-idea.md)** | Shortcut (Windows), refactor, debug, Spring Boot tooling, HTTP Client, plugin wajib | Pas baru buka IntelliJ / mau cepat |
| **[spring-boot-foundations.md](./spring-boot-foundations.md)** | Apa itu Spring Boot, init project, Maven & `pom.xml`, tambah dependency, struktur package, DI, profiles, dev workflow | Pas baru mulai project / lupa dasar |
| **[spring-boot-production.md](./spring-boot-production.md)** | Uang (`BigDecimal`), JPA & auditing, transaksi & locking, idempotency, double-entry, exception, security, async, testing, **20 pitfall** | Pas bikin fitur finansial / sebelum ship |

## Cara pakai

1. **Baca foundations dulu** kalau masih ragu soal Maven/DI/struktur.
2. **Taruh intellij-idea.md di tab kedua** — diulang tiap hari sampai shortcut nempel (atau pakai plugin **Key Promoter X** biar otomatis).
3. **production.md dibaca saat bikin fitur sensitif** (transfer, saldo, OTP). Bagian §15 "Mindset" — itu pertanyaan yang akan kamu dapat di interview fintech.

## Konteks project

- **Stack:** Java 17, Spring Boot 3.2.5, Maven, Spring Web/Data JPA/Security/Redis, JWT (jjwt), Lombok, OpenAPI.
- **Database:** H2 in-memory (local), MySQL, MSSQL — via Spring profile.
- **Arsitektur:** `controller → service → repository → entity`, DTO terpisah (request/response), interface-based provider (Otp/Sms/Notification) yang di-swap per profile.
- **Karakter finansial:** `BigDecimal` precision 19/scale 4, `@Version` optimistic lock, pessimistic lock dengan ordering anti-deadlock, idempotency via `referenceId`, double-entry ledger, audit log.

## Filosofi catatan ini

> Banyak tutorial cuma ngajarin "cara jalan". Catatan ini ngajarin **kenapa** dan **apa yang bisa meledak**.
> Kalau kamu paham §14 (20 pitfall) di production.md, kamu udah di atas rata-rata pemula Java.

---

*Update terakhir: 2026-07-08.*
