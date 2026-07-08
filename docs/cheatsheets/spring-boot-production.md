# Cheatsheet — Spring Boot Production-grade (yang wajib dicermati)

> Ini bagian paling penting buat kamu yang **belajar serius**. Beda antara "jalan" dan "production-grade" ada di sini.
> Semua contoh diambil dari kode-mu sendiri (`TransferService`, `BaseEntity`, `Account`).

---

## 1. UANG — jangan pernah pakai `double` / `float`

```java
System.out.println(0.1 + 0.2);   // 0.30000000000000004  ❌
```

`double` = floating point, presisinya terbatas. Untuk uang, itu **fatal**. Dalam jutaan transaksi, selisih pecahan bisa jadi miliaran (ini cerita kebobolan uang beneran di beberapa bank).

### Pakai `BigDecimal` — selalu

Dari `Account.java`:
```java
@Column(nullable = false, precision = 19, scale = 4)
@Builder.Default
private BigDecimal balance = BigDecimal.ZERO;
```

| Aspek | Aturan |
|---|---|
| **Tipe** | `BigDecimal`, bukan `double`/`float`. |
| **Precision / scale** | `precision=19, scale=4` → 19 digit total, 4 di belakang koma. Scale 4 lazim di banking (mata uang ada yang punya sub-cent + buffer rounding). |
| **Default** | Selalu inisialisasi `BigDecimal.ZERO`, **JANGAN** `null`. `null.add(x)` → NPE. |
| **Immutable** | `balance.add(x)` **tidak** mengubah `balance`; return object baru. Wajib: `balance = balance.add(x)`. |
| **Comparing** | Pakai `.compareTo()`, **bukan** `.equals()`. `new BigDecimal("1.0").equals(new BigDecimal("1.00"))` → **false** (beda scale)! `.compareTo()` → 0 (sama). |
| **Rounding** | Selalu explicit `RoundingMode` (mis. `HALF_UP`). Kalau nggak → `ArithmeticException` saat hasil tak hingga (1/3). |
| **Konstruktor** | Pakai `new BigDecimal("0.05")` (String), **bukan** `new BigDecimal(0.05)` (double) — double sudah kehilangan presisi sebelum jadi BigDecimal. |

Contoh di `Account.java` (pola yang benar):
```java
public void credit(BigDecimal amount) { this.balance = this.balance.add(amount); }
public void debit(BigDecimal amount)  { this.balance = this.balance.subtract(amount); }
public boolean canDebit(BigDecimal amount) {
    return this.status == AccountStatus.ACTIVE
        && this.balance.compareTo(amount) >= 0;   // >= pakai compareTo
}
```

> **Currency:** kalau sistem multi-currency, simpan kolom `currency` (ISO 4217, "IDR") di tiap baris, **dan jangan pernah jumlah dari mata uang berbeda**. Project-mu bahkan dengan benar menolak cross-currency di `TransferService` (`if (!sender.getCurrency().equals(receiver.getCurrency())) throw ...`).

---

## 2. Desain Entity & Auditing

Dari `BaseEntity.java` — ini superclass untuk **semua** entity. Hafal polanya:

```java
@Getter @Setter
@MappedSuperclass                                  // field diwariskan, TAPI class ini bukan tabel
@EntityListeners(AuditingEntityListener.class)    // Spring auto-isi createdAt/updatedAt
public abstract class BaseEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)   // immutable
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version                                        // ← OPTIMISTIC LOCK (lihat §4)
    private Long version;
}
```

### Yang dicermati

| Annotation | Kenapa |
|---|---|
| `@MappedSuperclass` | field warisan ke tabel anak, tapi `BaseEntity` sendiri nggak jadi tabel. Alternatif: `@Inheritance` (tabel per class / joined) — beda use case. |
| `@CreatedDate` / `@LastModifiedDate` | auto-isi timestamp. **Syarat:** harus ada `@EnableJpaAuditing` di salah satu `@Configuration`. Project-mu taruh di `JpaAuditingConfig.java`. |
| `updatable = false` (createdAt) | created_at nggak boleh berubah setelah dibuat. Pertahanan di level DB. |
| `@Version` | optimistic lock. Baca detail §4 — ini penting. |
| `Instant` (bukan `LocalDateTime`) | `Instant` = UTC absolut, aman untuk distributed + timezone. Tz display diatur di presentation layer. |

### Mapping relasi (dari `Account.java`)

```java
@ManyToOne(fetch = FetchType.LAZY, optional = false)
@JoinColumn(name = "user_id", nullable = false, foreignKey = @ForeignKey(name = "fk_accounts_user"))
private User user;
```

**Aturan `FetchType`:**

| FetchType | Perilaku | Pilih kalau |
|---|---|---|
| `LAZY` (default untuk `@ManyToOne`/`@OneToOne` sebenarnya `EAGER` — **override ke LAZY!**) | data baru di-load saat diakses | ** Hampir selalu ini.** Mencegah load seluruh grafik object. |
| `EAGER` | langsung join & load | jarang. Hanya data kecil yang pasti dipakai. |

> **Pitfall N+1:** kalau loop list entity lalu akses relasi `LAZY`-nya → tiap akses = 1 query extra (N+1 query). Solusi: `@EntityGraph`, `FETCH JOIN` di query, atau DTO projection.

> **Pitfall LazyInitializationException:** akses field `LAZY` di luar transaction (sudah di-commit / session tutup) → error. Makanya entity **nggak boleh** di-return langsung dari controller. Map ke DTO di dalam service/transaction.

### Index & constraint eksplisit

```java
@Table(name = "accounts", indexes = {
    @Index(name = "idx_accounts_number", columnList = "account_number", unique = true),
    @Index(name = "idx_accounts_user_id", columnList = "user_id")
})
```
- Kasih `name` di `@Index` → bisa direferensikan di migration, konsisten antar environment.
- `unique = true` di level `@Index` **dan** `@Column(unique=true)` — pertahanan ganda.
- Foreign key dikasih nama (`fk_accounts_user`) → debugging & migration lebih mudah.

### Enum mapping

```java
@Enumerated(EnumType.STRING)   // ← WAJIB STRING, bukan ORDINAL
@Column(name = "account_type", nullable = false, length = 20)
private AccountType accountType;
```

**Kenapa `EnumType.STRING`?** `ORDINAL` simpan urutan (0,1,2). Kalau kamu reorder enum atau sisip di tengah → semua data lama salah baca. **Bencana.** Selalu `STRING` + `length` cukup.

---

## 3. Transaksi — `@Transactional` itu serius

```java
@Transactional(isolation = Isolation.READ_COMMITTED, rollbackFor = Exception.class)
public TransactionResponse execute(...) { ... }
```

### Apa itu transaction?

Transaction = **unit of work yang ACID**: All-or-Nothing. Di `TransferService.execute()`:
- debit sender
- credit receiver
- insert 2 baris ledger

Kalau salah satu gagal, **semua rollback**. Tidak ada uang hilang / muncul dari udara.

### Default `@Transactional` yang berbahaya kalau nggak dipahami

| Default | Perilaku | Catatan |
|---|---|---|
| `rollbackFor` | hanya rollback **unchecked** exception (`RuntimeException`). | **Pitfall:** checked exception (yang harus `throws`) **tidak** rollback! Makanya project-mu tulis eksplisit `rollbackFor = Exception.class` → aman untuk semua. |
| `isolation` | `DEFAULT` (biasanya `READ_COMMITTED`). | lihat §4 |
| `propagation` | `REQUIRED` (gabung ke transaction yang ada, atau bikin baru). | |
| `readOnly` | `false`. | Set `true` untuk method baca → optimasi (Hibernate skip dirty-check). Lihat `requestOtp()` di project-mu: `@Transactional(readOnly = true)`. |

### Aturan emas `@Transactional` (sering dilanggar)

1. **Hanya jalan via Spring proxy (public method, dipanggil dari luar class).**
   - Method `private` → **diabaikan**, nggak ada transaction.
   - Method `public` dipanggil dari method lain di class yang sama (self-invocation) → **transaction nggak aktif** (karena lewat `this`, bukan proxy).
   - Solusi self-invocation: taruh method di bean terpisah, atau inject diri sendiri via `@Lazy`.

2. **Taruh `@Transactional` di service, bukan controller/repo.** Repo punya transaction sendiri untuk operasi CRUD simple.

3. **Jangan catch exception di dalam method `@Transactional` lalu lanjut** — itu menenggelamkan sinyal rollback. Kalau harus catch (seperti notifikasi best-effort di project-mu), pastikan itu set operasi utama, dan tidak dalam transaction scope yang sama untuk hal yang harusnya commit/rollback bareng.

4. **`open-in-view: false`** (lihat di `application.yml` project-mu) — matikan anti-pattern di mana transaction dipertahankan sampai view rendering.

### Isolation level — kapan pakai apa

| Level | Mencegah | Trade-off |
|---|---|---|
| `READ_UNCOMMITTED` | (hampir) tidak ada | paling cepat, paling kotor. Hampir tak pernah. |
| `READ_COMMITTED` (default) | dirty read | masih bisa non-repeatable read, phantom read |
| `REPEATABLE_READ` | + non-repeatable read | masih bisa phantom read (MySQL InnoDB default-nya ini, phantom di-handle via gap lock) |
| `SERIALIZABLE` | semua anomaly | paling lambat, lock berat |

Project-mu pakai `READ_COMMITTED` + **pessimistic lock manual** untuk transfer — kombinasi yang realistis (default isolation + lock eksplisit di data sensitif). Kalau interviewer tanya "kenapa nggak SERIALIZABLE aja?" → jawab: SERIALIZABLE global bikin throughput anjlok. Lebih baik isolation default + lock hanya di resource yang benar-benar critical.

---

## 4. Concurrency & Locking — balapan transfer

Skenario: dua request bersamaan, transfer dari rekening A. Tanpa proteksi:
- A saldo 100.000
- Request 1 baca: 100.000, debit 60.000 → 40.000
- Request 2 baca: 100.000 (belum lihat 40.000), debit 60.000 → 40.000
- Hasil: 40.000, padahal harusnya **gagal** (saldo minus). Uang hilang.

### Dua strategi locking

#### A. Optimistic Locking — pakai `@Version`

```java
@Version
private Long version;
```

Cara kerja:
- Tiap row punya `version`.
- Saat UPDATE, Hibernate cetak: `UPDATE ... SET balance=?, version=version+1 WHERE id=? AND version=?`.
- Kalau version di DB ≠ version yang kita baca → **0 row terupdate** → lempar `OptimisticLockException`.
- Cocok untuk: konflik jarang, read-heavy, tidak ingin nge-lock data.

> Spring Data JPA secara otomatis pakai `@Version` jika ada. Tangkap `ObjectOptimisticLockingFailureException` di service untuk retry / kasihtahu user.

#### B. Pessimistic Locking — `SELECT ... FOR UPDATE`

Saat kamu **pasti** konflik tinggi (transfer, update saldo), lock baris di DB sampai transaction selesai.

Di repo project-mu (`AccountRepository`):
```java
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("select a from Account a where a.accountNumber = :n")
Optional<Account> findByAccountNumberForUpdate(@Param("n") String n);
```

`PESSIMISTIC_WRITE` → `SELECT ... FOR UPDATE` → baris terkunci, request lain nunggu sampai commit/rollback.

### Lock ordering — cegah deadlock (lihat `TransferService`)

**Deadlock skenario:**
- Tx1: transfer A → B. Lock A, lalu mau lock B.
- Tx2: transfer B → A. Lock B, lalu mau lock A.
- Tx1 nunggu B (pegang Tx2), Tx2 nunggu A (pegang Tx1) → **deadlock**.

**Solusi project-mu** — selalu lock dengan **urutan konsisten** (account number lebih kecil duluan):

```java
String firstNumber  = req.getFromAccountNumber().compareTo(req.getToAccountNumber()) < 0
                    ? req.getFromAccountNumber() : req.getToAccountNumber();
String secondNumber = firstNumber.equals(req.getFromAccountNumber())
                    ? req.getToAccountNumber() : req.getFromAccountNumber();

Account firstLocked  = accountRepository.findByAccountNumberForUpdate(firstNumber).orElseThrow(...);
Account secondLocked = accountRepository.findByAccountNumberForUpdate(secondNumber).orElseThrow(...);
```

Karena kedua tx lock urutan yang sama, tidak akan deadlock. Ini **pola yang harus diingat** untuk semua operasi multi-resource.

---

## 5. Idempotency — anti double-charge

Client (mobile app) kirim transfer → network timeout → client **retry**. Tanpa idempotency → double-charge.

### Pola di `TransferService`

```java
// Client WAJIB kirim idempotencyKey unik per operasi (mis. "order-uuid-xxx")
List<Transaction> existing = transactionRepository.findByReferenceId(req.getIdempotencyKey());
if (!existing.isEmpty()) {
    return existing.stream()
        .filter(t -> t.getType() == TransactionType.TRANSFER_OUT)
        .findFirst()
        .map(TransactionResponse::from)
        .orElseThrow(() -> new BusinessException("Transaksi ambigu", HttpStatus.CONFLICT));
}
// ... lanjut eksekusi transfer baru
Transaction out = Transaction.builder().referenceId(req.getIdempotencyKey())...
```

Aturan:
1. **Client generate key unik** (UUID) per intent operasi. Kirim sebagai `idempotencyKey`.
2. **Server cek dulu** apakah key sudah ada → kalau ya, balikin hasil lama, **jangan eksekusi ulang**.
3. **Unique constraint** pada `referenceId` (atau kolom idempotency) di DB → pertahanan terakhir kalau dua request benar-benar bersamaan (race). Salah satu akan dapat `DataIntegrityViolationException`.

> Ini kontrak API: **POST yang mengubah state harus dukung idempotency.** GET sudah idempoten by nature.

---

## 6. Double-Entry Ledger — prinsip akuntansi

Di `TransferService`, 1 transfer = **2 baris transaksi**:

```java
Transaction out = Transaction.builder().type(TransactionType.TRANSFER_OUT)...amount=req.getAmount()...
Transaction in  = Transaction.builder().type(TransactionType.TRANSFER_IN)...amount=req.getAmount()...
transactionRepository.saveAll(List.of(out, in));
```

Kenapa? **Saldo total sistem tidak boleh berubah.** Uang keluar dari satu saku, masuk saku lain. Kalau cuma simpan 1 baris "transfer X→Y", kamu kehilangan kemampuan audit per rekening (saldo historis per account).

> Setiap `Transaction` punya `balanceAfter` (saldo rekening tsb setelah transaksi) → snapshot. Ini cara membaca history tanpa re-play seluruh ledger.

---

## 7. Exception Handling — translate ke HTTP yang benar

### Struktur project-mu

```
exception/
├── BusinessException.java            ← exception bisnis generik (bawa HttpStatus)
├── ResourceNotFoundException.java    ← 404
├── InsufficientBalanceException.java ← 422 / 400
├── InvalidOtpException.java          ← 401/422
└── GlobalExceptionHandler.java       ← @ControllerAdvice, tangkap semua
```

### `@ControllerAdvice` — single source of truth untuk error response

Spring menangkap exception yang lempar dari mana pun, dan format response konsisten. Pola:

```java
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ApiResponse<?>> handleNotFound(ResourceNotFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(ApiResponse.error(404, ex.getMessage()));
    }

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiResponse<?>> handleBusiness(BusinessException ex) {
        return ResponseEntity.status(ex.getStatus())
            .body(ApiResponse.error(ex.getStatus().value(), ex.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)   // @Valid gagal
    public ResponseEntity<ApiResponse<?>> handleValidation(MethodArgumentNotValidException ex) {
        Map<String,String> errors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors()
            .forEach(f -> errors.put(f.getField(), f.getDefaultMessage()));
        return ResponseEntity.badRequest().body(ApiResponse.error(400, "Validasi gagal", errors));
    }

    @ExceptionHandler(Exception.class)   // catch-all, paling akhir
    public ResponseEntity<ApiResponse<?>> handleUnknown(Exception ex) {
        log.error("Unexpected error", ex);
        return ResponseEntity.status(500)
            .body(ApiResponse.error(500, "Terjadi kesalahan tak terduga"));
    }
}
```

### HTTP status code yang benar

| Kondisi | Status |
|---|---|
| Validasi gagal (format salah) | `400 Bad Request` |
| Belum login / token salah | `401 Unauthorized` |
| Login tapi tidak boleh akses resource ini | `403 Forbidden` |
| Resource tidak ada | `404 Not Found` |
| Konflik (idempotency, duplikat) | `409 Conflict` |
| Request valid tapi ditolak bisnis (saldo kurang, rekening diblokir) | `422 Unprocessable Entity` |
| Server error | `500 Internal Server Error` |

> Aturan: **service lempar exception semantik** (`InsufficientBalanceException`), **bukan** return status code. Controller/advice yang translate. Ini menjaga service agnostik HTTP (lihat §4 foundations).

### JANGAN bocorin detail internal

```java
// ❌ bocor stack trace / query → info buat attacker
return ResponseEntity.status(500).body(ex.getStackTrace());

// ✅ pesan generic ke user, log detail di server
log.error("DB error", ex);
return ResponseEntity.status(500).body(ApiResponse.error(500, "Layanan tidak tersedia"));
```

---

## 8. Validasi input

Tambahkan `spring-boot-starter-validation` (sudah ada di project-mu). Lalu di DTO request:

```java
public record TransferRequest(
    @NotBlank(message = "Rekening asal wajib") String fromAccountNumber,
    @NotBlank String toAccountNumber,
    @NotNull @DecimalMin(value = "0.01", message = "Minimal transfer 0.01")
    @Digits(integer = 17, fraction = 4)             // match precision DB!
    BigDecimal amount,
    @NotBlank @Size(min = 6, max = 6) String otp,
    @NotBlank String idempotencyKey                 // wajib (idempotency)
) {}
```

Di controller: `public ResponseEntity<...> transfer(@Valid @RequestBody TransferRequest req)`.

Annotation yang sering:
| Annotation | Fungsi |
|---|---|
| `@NotNull` | tidak null (boleh kosong string) |
| `@NotEmpty` | tidak null dan tidak kosong (collection/string) |
| `@NotBlank` | tidak null dan ada karakter non-whitespace |
| `@Size(min,max)` | panjang |
| `@Min` / `@Max` | angka |
| `@DecimalMin` / `@DecimalMax` | BigDecimal |
| `@Digits` | batasi integer/fraction digit |
| `@Email` / `@Pattern` | format |
| `@Positive` / `@PositiveOrZero` | > 0 |

> **Penting:** validasi `@Digits(integer=17, fraction=4)` harus **match** dengan kolom DB (`precision=19, scale=4`). Kalau tidak, request lolos validasi tapi gagal insert → error 500 ke user.

---

## 9. Security — checklist minimum

### Autentikasi: JWT stateless

Project-mu pakai flow:
1. `POST /api/auth/login` → verify password (BCrypt) → generate JWT.
2. Client taruh JWT di header `Authorization: Bearer <token>`.
3. `JwtAuthenticationFilter` intercept tiap request → verify signature → set `SecurityContext`.
4. Controller akses user via `@AuthenticationPrincipal` atau `SecurityContextHolder`.

Yang dicermati:
- **Secret JWT** → simpan di env var (`${JWT_SECRET:...}`), **bukan** hardcode. Rotasi berkala.
- **Expiration** → access token pendek (project-mu: 1 jam), refresh token panjang (7 hari).
- **Algorithm** → pakai HS256+ dengan secret ≥ 256 bit, atau RS256 dengan key pair. JANGAN `none`.

### Password hashing

```java
@Bean
public PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder(12);   // cost factor 10-12
}
```
- **Selalu** hash. `rawPassword.equals(storedRaw)` = malapetaka.
- BCrypt built-in salt. Cost factor tinggi = lambat = tahan brute-force.

### Authorization (bukan cuma autentikasi)

Sudah benar di `TransferService`:
```java
if (!from.getUser().getEmail().equalsIgnoreCase(actorEmail)) {
    throw new BusinessException("Bukan pemilik rekening", HttpStatus.FORBIDDEN);
}
```
User boleh login, tapi **tidak boleh transfer dari rekening orang lain**. Selalu cek kepemilikan resource (IDOR / Insecure Direct Object Reference = celah klasik).

### SecurityFilterChain modern (Spring Security 6, tanpa `WebSecurityConfigurerAdapter`)

```java
@Bean
public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
    http
      .csrf(csrf -> csrf.disable())                 // stateless API = CSRF off
      .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
      .authorizeHttpRequests(auth -> auth
          .requestMatchers("/api/auth/**", "/swagger-ui/**", "/v3/api-docs/**", "/h2-console/**").permitAll()
          .anyRequest().authenticated())
      .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);
    return http.build();
}
```

### Checklist secret & config

- [ ] `.env` di `.gitignore` (project-mu sudah).
- [ ] Tidak ada secret asli di `application.yml` — pakai `${ENV_VAR}`.
- [ ] Production: `ddl-auto: validate` + migration tool (Flyway/Liquibase), **bukan** `create-drop`.
- [ ] HTTPS di production (TLS termination di load balancer / reverse proxy).
- [ ] Rate limiting di endpoint sensitif (OTP — project-mu: `max-verify-attempts: 5`, `rate-limit-max: 3`).

---

## 10. Profiles & Feature Toggle — provider swapping

Project-mu punya pola elegan: **interface + implementasi per profile**.

```
OtpStore (interface)
├── InMemoryOtpStore   ← @Profile("local")      dev, simpel
└── RedisOtpStore      ← @Profile("!local")     prod, TTL native Redis

SmsSender (interface)
├── LogSmsSender       ← @Profile("local")      cuma log
└── TwilioSmsSender    ← @Profile("!local")     kirim SMS beneran

NotificationBus (interface)
├── InMemoryNotificationBus
└── RedisNotificationBus
```

Service inject interface → Spring pilih implementasi sesuai profile. **Berguna:**
- Dev nggak butuh Redis/Twilio jalan.
- Production pakai infra nyata tanpa ubah kode bisnis.
- Test bisa inject mock.

Cara:
```java
@Service @Profile("local")
public class InMemoryOtpStore implements OtpStore { ... }

@Service @Profile("!local")
public class RedisOtpStore implements OtpStore { ... }

// di service: cuma kenal interface
@RequiredArgsConstructor
public class OtpService {
    private final OtpStore otpStore;   // Spring inject yang aktif
}
```

Atau pakai `@ConditionalOnProperty(name = "app.feature.x", havingValue = "true")` untuk toggle per-feature.

---

## 11. Async — `@Async`

`@EnableAsync` di main class (project-mu ada), lalu:
```java
@Async
public void sendOtpSms(String phone, String code) { ... }
```
Method jalan di thread pool terpisah → caller langsung lanjut, nggak nunggu SMS terkirim.

**Pitfall (penting):**
1. `@Async` sama kayak `@Transactional`: **harus public, dipanggil dari luar class** (via proxy). Self-invocation = sync.
2. `@Async` method **meninggalkan transaction caller**. Jangan andalkan transaction context di dalamnya.
3. Return harus `void`, `Future`, atau `CompletableFuture`. Tangkap exception pakai `AsyncUncaughtExceptionHandler`.
4. Default pakai `SimpleAsyncTaskExecutor` (buat thread baru tiap kali — buruk). **Override** dengan `ThreadPoolTaskExecutor` + `@Configuration`.

> Project-mu dengan benar bungkus notifikasi transfer dalam `try/catch` (best-effort) — notifikasi **tidak boleh** menggagalkan transfer. Async cocok untuk hal2 begini (fire-and-forget), tapi pastikan idempotent dan ada retry/DLQ di production.

---

## 12. Testing

Project-mu punya `AccountUnitTest` (unit) dan `TransferServiceIntegrationTest` (integration). Beda tipenya:

| Tipe | Annotation | Spring context | Kecepatan | Untuk |
|---|---|---|---|---|
| **Unit test** | (tanpa Spring) atau `@ExtendWith(MockitoExtension.class)` | tidak | cepat | logic murni, mock dependency |
| **Slice** | `@DataJpaTest` / `@WebMvcTest` | sebagian | sedang | layer spesifik (repo/controller) |
| **Integration** | `@SpringBootTest` | penuh | lambat | alur end-to-end, termasuk DB |

### Unit test pattern (Arrange-Act-Assert)

```java
@Test
void debit_shouldReduceBalance() {
    // Arrange
    Account acc = Account.builder().balance(new BigDecimal("100000")).build();

    // Act
    acc.debit(new BigDecimal("30000"));

    // Assert
    assertThat(acc.getBalance()).isEqualByComparingTo("70000");  // BigDecimal: pakai comparingTo!
}
```

> `isEqualByComparingTo` (AssertJ) untuk BigDecimal — abaikan beda scale. Lebih aman dari `.equals`.

### Integration test dengan `@SpringBootTest`

```java
@SpringBootTest
@ActiveProfiles("test")        // pakai profile khusus test (H2)
@AutoConfigureTestDatabase     // replace DB dengan embedded
@Transactional                 // tiap test rollback otomatis (isolasi)
class TransferServiceIntegrationTest { ... }
```

Untuk mock dependency yang eksternal (Twilio, Redis) → `@MockBean`:
```java
@MockBean SmsSender smsSender;   // Spring inject mock ke context
```

Yang **wajib** di-test untuk transfer (lihat `TransferServiceIntegrationTest`):
- [ ] Transfer sukses → saldo berkurang/berambah tepat, 2 baris ledger terbentuk.
- [ ] Saldo kurang → `InsufficientBalanceException`.
- [ ] Bukan pemilik rekening → `403`.
- [ ] OTP salah → gagal.
- [ ] **Idempotency**: kirim `idempotencyKey` sama dua kali → cuma 1 eksekusi, response kedua = response pertama.
- [ ] OTP salah 5x → hangus.
- [ ] Transfer A→B dan B→A bersamaan → tidak deadlock (tes ini susah, bisa pakai `CountDownLatch` + multi-thread).

---

## 13. Observability & Logging

```java
@Slf4j   // Lombok: auto-bikin `private static final Logger log = ...`
public class TransferService {
    ...
    log.info("Transfer executed ref={} amount={} from={} to={}", ref, amount, from, to);
}
```

Aturan:
- **Log structured**, hindari string concat (`+`). Pakai placeholder `{}` → SLF4J lazy-evaluate (hemat CPU kalau level dimatikan).
- **JANGAN log data sensitif**: password, OTP, token JWT, nomor kartu full. Masking bila perlu (`token=ab...xy`).
- Level: `ERROR` (gagal), `WARN` (potensi masalah, misal notifikasi gagal best-effort), `INFO` (event penting: transfer sukses), `DEBUG`/`TRACE` (diagnostik, off di prod).
- Tambah **Actuator** + **Micrometer** untuk metrics & health endpoint di production.
- Pertimbangkan **trace ID** (Sleuth / Micrometer Tracing) supaya log satu request bisa ditelusuri lintas service.

---

## 14. Pitfall index (ceklis sebelum ship)

| # | Pitfall | Cek |
|---|---|---|
| 1 | Uang pakai `double` | ganti `BigDecimal` |
| 2 | `@Transactional` di private method / self-invocation | public + beda bean |
| 3 | `rollbackFor` default → checked exception tidak rollback | tulis `rollbackFor = Exception.class` |
| 4 | Tidak ada locking → lost update | `@Version` atau pessimistic |
| 5 | Deadlock karena lock acak | lock ordering konsisten |
| 6 | Double-charge karena retry client | idempotency key + unique constraint |
| 7 | LazyInitializationException | map entity → DTO dalam transaction |
| 8 | `ddl-auto: create-drop` di prod | `validate` + Flyway |
| 9 | `open-in-view: true` | matikan |
| 10 | Secret hardcode di yml | env var |
| 11 | Password plain / weak hash | BCrypt |
| 12 | Tidak cek authorization (IDOR) | verify ownership tiap resource |
| 13 | Exception bocor stack trace ke user | catch-all generic |
| 14 | Validasi `@Digits` ≠ kolom DB | match precision/scale |
| 15 | `EnumType.ORDINAL` | ganti `STRING` |
| 16 | `@Async` self-invocation / tanpa executor config | public + ThreadPoolTaskExecutor |
| 17 | `equals` buat BigDecimal | `compareTo` |
| 18 | Notifikasi/async menggagalkan operasi utama | best-effort try/catch |
| 19 | Tidak ada audit log | `AuditService` (project-mu ada) |
| 20 | Tidak test idempotency & concurrency | integration test |

---

## 15. Mindset production-grade (untuk interview & real work)

> Pertanyaan yang harus kamu jawab sebelum nulis 1 baris kode finansial:
>
> 1. **Apakah operasi ini atomik?** (kriteria: semua langkah atau tidak sama sekali)
> 2. **Apa yang terjadi kalau di tengah jalan mati lampu / crash?** (recovery, idempotency)
> 3. **Apa yang terjadi kalau 2 request bersamaan datang?** (locking, deadlock)
> 4. **Apakah saldo bisa jadi tidak konsisten?** (double-entry, audit trail)
> 5. **Bisakah user A membaca/mengubah data user B?** (authorization)
> 6. **Bagaimana saya tahu kalau ada yang aneh?** (logging, metrics, alerting)
> 7. **Bagaimana saya rollback kalau deploy rusak?** (migration, feature flag)

Kalau kamu jawab ke-7 itu, kamu sudah berpikir seperti engineer fintech, bukan pemula.

---

> Kembali ke **[spring-boot-foundations.md](./spring-boot-foundations.md)** untuk dasar init/Maven/struktur, atau **[intellij-idea.md](./intellij-idea.md)** untuk produktivitas editor.
