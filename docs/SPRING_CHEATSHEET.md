# Spring Boot Cheatsheet

## Struktur mental

Spring itu **IoC (Inversion of Control) container**. Kamu tidak `new` object; Spring yang buat, atur lifecycle, dan inject dependency-nya.

## Stereotype annotation (semua bikin bean)

| Anotasi | Kapan |
|---------|-------|
| `@Component` | Generic — bean apa saja |
| `@Service` | Business logic |
| `@Repository` | Data access; auto-translate exception JPA |
| `@Controller` | MVC controller (return view) |
| `@RestController` | REST API (return body JSON, `@Controller + @ResponseBody`) |
| `@Configuration` | Class yang define bean pakai `@Bean` |

## Dependency Injection — 3 gaya

```java
// 1) Constructor injection — RECOMMENDED
@Service
public class AuthService {
    private final UserRepository repo;      // final = immutable
    public AuthService(UserRepository repo) { this.repo = repo; }
}

// Dengan Lombok:
@Service
@RequiredArgsConstructor
public class AuthService {
    private final UserRepository repo;  // auto-generate constructor
}

// 2) Field injection — dihindari (sulit di-test)
@Service
public class AuthService {
    @Autowired private UserRepository repo;
}

// 3) Setter injection — jarang
```

**Kenapa constructor injection?**
- Field bisa `final` → immutable
- Fail-fast: kalau missing bean, error di startup
- Lebih mudah unit test (bikin manual `new AuthService(mockRepo)`)

## Konfigurasi eksternal

```java
@Value("${app.jwt.secret}")
private String secret;

// atau typesafe:
@ConfigurationProperties(prefix = "app.jwt")
public class JwtProperties { ... }
```

Nilai dari `application.yml` / `application.properties` / env var / command line.

## `@Transactional`

```java
@Transactional
public void transfer(...) { ... }
```

- Proxy start transaksi sebelum method, commit setelah, rollback saat unchecked exception.
- **Wajib** untuk operasi ubah banyak row (mis. debit + credit).
- **Read-only** untuk query: `@Transactional(readOnly = true)` — hint ke Hibernate & DB.

## Spring Data JPA — Query Method Derivation

```java
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    boolean existsByPhoneNumber(String phone);
    List<Account> findByUserIdAndStatus(Long userId, AccountStatus status);
}
```

Spring parse nama method → SQL. Tidak perlu implementasi.

Custom query:
```java
@Query("SELECT a FROM Account a WHERE a.balance > :min")
List<Account> findRichAccounts(@Param("min") BigDecimal min);
```

Native SQL:
```java
@Query(value = "SELECT * FROM accounts WHERE ...", nativeQuery = true)
```

## Entity Lifecycle (JPA)

- **Transient**: baru `new`, belum ke DB.
- **Persistent (managed)**: sudah di-`save()` / diambil dari DB. Perubahan tracked otomatis (dirty checking).
- **Detached**: di luar `@Transactional`, tidak tracked.
- **Removed**: sudah `delete()`, akan dihapus saat commit.

## Validation

`@Valid @RequestBody LoginRequest req` di controller → Spring validate pakai Bean Validation annotation:
- `@NotBlank`, `@NotNull`, `@Size(min, max)`, `@Email`, `@Pattern(regexp)`, `@Min`, `@Max`, `@DecimalMin`, `@Digits`.
- Kalau invalid → `MethodArgumentNotValidException`, ditangani `GlobalExceptionHandler`.

## Spring Security singkat

```
Request → FilterChain → JwtAuthenticationFilter (kita) → UsernamePasswordAuthFilter → Controller
```

`SecurityFilterChain`:
- `authorizeHttpRequests(...)` — daftar URL public vs authenticated
- `sessionManagement(STATELESS)` — no HTTP session
- `csrf().disable()` — aman kalau stateless + no cookie session
- `addFilterBefore(jwt, UsernamePasswordAuthFilter.class)` — pasang filter kita

Method-level: `@PreAuthorize("hasRole('ADMIN')")` di service/controller.

## Interview traps yang sering muncul

**Q: Spring vs Spring Boot?**
Spring = framework (DI, MVC, JDBC, etc). Spring Boot = wrapper yang auto-configure, embed server, starter POMs. Tanpa Boot, kamu setup semua manual (Tomcat, DispatcherServlet XML).

**Q: Bean scope?**
Default `singleton` — satu instance per container. Alternatif: `prototype` (instance baru tiap inject), `request`, `session` (untuk web).

**Q: Bagaimana Spring tahu bean mana yang harus di-inject?**
Berdasarkan type. Kalau ada 2 bean type sama, harus pakai `@Qualifier("name")` atau `@Primary`.

**Q: Bagaimana handle circular dependency?**
Constructor injection akan fail startup (Spring lempar error). Solusi: pakai setter/field injection untuk salah satu, atau **refactor**. Circular dependency biasanya code smell.

**Q: `@RestController` return `ResponseEntity<T>` vs return object langsung?**
Kalau kamu butuh set status code / header custom, pakai `ResponseEntity`. Kalau enough default 200, return object langsung juga OK.

**Q: Aktif Spring profile?**
`spring.profiles.active=local` di YAML, atau env `SPRING_PROFILES_ACTIVE=prod`, atau CLI `-Dspring.profiles.active=prod`.

**Q: Actuator?**
`spring-boot-starter-actuator` → endpoint monitoring `/actuator/health`, `/actuator/metrics`, `/actuator/info`. Wajib di production.

**Q: Bagaimana logging?**
Spring Boot default pakai Logback via SLF4J. `@Slf4j` (Lombok) → auto `log` variable:
```java
@Slf4j
public class Foo {
    void bar() { log.info("hi {}", name); }
}
```

**Q: Bagaimana handle async?**
`@EnableAsync` di config + `@Async` di method → jalan di thread pool. Return `void` atau `CompletableFuture<T>`. Contoh: `AuditService.record()` di project ini.
