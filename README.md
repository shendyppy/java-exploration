# SMBC Banking Demo — Full Stack Interview Prep

Proyek demo perbankan yang sengaja dibuat menyerupai struktur real-world untuk persiapan interview posisi
**Full Stack Developer (Java-heavy) di SMBC Indonesia**.

Tech stack sesuai job desk:
- **Backend**: Java 17, Spring Boot 3, JPA (Hibernate), Spring Security + JWT, Twilio SMS OTP, MySQL / MSSQL / H2
- **Frontend Web**: Next.js 14 (App Router) + React 18 + TypeScript — `frontend/web`
- **Frontend Mobile**: Expo SDK 57 + React Native 0.86 + TypeScript — `frontend/mobile`
- **DB migrasi & seeding**: H2 in-memory (default profile `local`), MySQL & MSSQL profile siap pakai

## Cara Menjalankan (5 menit)

### Prasyarat
- Java 17 (`java -version`)
- Maven 3.9+ (`mvn -v`)  — atau pakai `./mvnw` kalau kamu tambahkan wrapper
- Node.js 20+ (`node -v`) untuk frontend

### 1. Backend
```bash
cd backend
mvn spring-boot:run
```
Backend jalan di http://localhost:8080

- Swagger UI: http://localhost:8080/swagger-ui.html
- H2 Console: http://localhost:8080/h2-console (JDBC URL: `jdbc:h2:mem:banking;MODE=MySQL;DB_CLOSE_DELAY=-1`, user `sa`, password kosong)

### 2. Frontend — Web (Next.js)
```bash
cd frontend/web
npm install
npm run dev
```
Web jalan di http://localhost:3000

### 3. Frontend — Mobile (Expo / React Native)
```bash
cd frontend/mobile
npm install
npm run start   # atau: npx expo start
```
Scan QR pakai app **Expo Go** (wajib versi terbaru dari Play Store / App Store).

### 4. Akun demo yang di-seed otomatis
- `alice@smbc.test` / `password123` → rek 8001111111111, saldo 5.000.000
- `bob@smbc.test`   / `password123` → rek 8002222222222, saldo 1.000.000

## Fitur yang di-demo (semua yang biasa ditanya interviewer bank)

| Fitur | File utama | Konsep yang dipertunjukkan |
|-------|-----------|-------------------------------|
| Register + Login | `AuthService`, `AuthController` | Password hashing (BCrypt), JWT stateless |
| Buka rekening | `AccountService` | Layered architecture, DTO ↔ Entity |
| Transfer (2 step + OTP) | `TransferService`, `OtpService` | ACID transaction, pessimistic locking, idempotency, double-entry ledger |
| Mutasi (pagination) | `AccountController` | Spring Data pageable |
| Audit log | `AuditService` | Regulasi, async logging |
| Global error handler | `GlobalExceptionHandler` | `@RestControllerAdvice` |
| Role-based access | `SecurityConfig` | Spring Security `@EnableMethodSecurity` |

## Dokumen belajar

- `docs/INTERVIEW_PREP.md` — Rencana 3 hari + Q&A umum interview bank
- `docs/JAVA_CHEATSHEET.md` — Java untuk dev Node.js (mapping mental)
- `docs/SPRING_CHEATSHEET.md` — Anotasi & konsep Spring paling sering ditanya
- `docs/BANKING_CONCEPTS.md` — ACID, double-entry, idempotency, locking, OTP

## Struktur (kenapa begini?)

```
backend/src/main/java/com/smbc/banking/
├── BankingApplication.java     # main() Spring Boot
├── config/                     # @Configuration: Security, JPA auditing, Twilio, seeder
├── controller/                 # @RestController: HTTP layer, thin
├── dto/{request,response}/     # DTO: data yang keluar-masuk API
├── entity/                     # @Entity JPA: bentuk tabel di DB
├── enums/                      # Enum utk status/tipe (typed, aman)
├── exception/                  # Custom exception + GlobalExceptionHandler
├── repository/                 # Spring Data JPA interface (auto-generated impl)
├── security/                   # JWT provider, filter, UserDetailsService
├── service/                    # @Service: business logic, @Transactional
└── util/                       # helper (mis. AccountNumberGenerator)
```

Ini pola **Layered Architecture** yang standar Spring Boot:
```
Client → Controller → Service → Repository → DB
                                     ↑
                                  Entity/DTO
```

Kenapa lapisan? Setiap layer punya tanggung jawab jelas (Single Responsibility Principle):
- Controller: parsing request, validasi format, kembalikan HTTP status
- Service: orchestrasi business logic + `@Transactional`
- Repository: CRUD & query DB