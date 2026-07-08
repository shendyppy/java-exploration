# Cheatsheet — Spring Boot Foundations

> Tujuan: ngerti "kenapa" di balik kode, bukan cuma "cara". Contoh pakai project SMBC Banking yang udah ada (`backend/`).
> Spring Boot versi project-mu: **3.2.5**, Java **17**, build tool **Maven**.

---

## 1. Apa itu Spring Boot sebenarnya?

Spring (framework) itu heavy & butuh banyak konfigurasi manual. **Spring Boot** = opininya Spring: *convention over configuration*.

Tiga jimat yang bikin Spring Boot "boot":

| Fitur | Efek |
|---|---|
| **Auto-configuration** | Spring lihat classpath (library yang ada), lalu auto-bikin bean yang masuk akal. Ada `spring-boot-starter-data-jpa` + driver MySQL? Dia auto-config `DataSource` + `EntityManagerFactory`. |
| **Starter dependencies** | Satu dependency bawa banyak. `spring-boot-starter-web` sudah bawa Tomcat + Spring MVC + Jackson. |
| **Embedded server** | Tomcat jalan di dalam JAR. Tidak perlu deploy `.war` ke server terpisah. Cukup `java -jar app.jar`. |

Lihat `BankingApplication.java`:

```java
@SpringBootApplication   // = @Configuration + @EnableAutoConfiguration + @ComponentScan
@EnableAsync
public class BankingApplication {
    public static void main(String[] args) {
        SpringApplication.run(BankingApplication.class, args);
    }
}
```

- `@Configuration` → class ini boleh definisikan `@Bean`.
- `@EnableAutoConfiguration` → nyalakan auto-config.
- `@ComponentScan` → scan package `com.smbc.banking` dan sub-package-nya, cari `@Service`, `@Repository`, dll.

> **Aturan penting:** `BankingApplication` ada di **root package** (`com.smbc.banking`). Kalau dipindah ke sub-package dalam, `@ComponentScan` cuma scan ke bawahnya → service di package lain nggak ketemu. Ini penyebab #1 bean-not-found di pemula.

---

## 2. Init project baru

### Cara A — Spring Initializr (start.spring.io)

1. Buka https://start.spring.io
2. Pilih: **Maven**, **Java 17** (atau 21), **Spring Boot 3.x** (versi stabil, jangan `SNAPSHOT`/`M` untuk belajar).
3. Group: `com.smbc`, Artifact: `banking`, Packaging: **Jar**.
4. Tambah dependency (Add Dependencies):
   - Spring Web
   - Spring Data JPA
   - Validation
   - Lombok
   - (database driver sesuai kebutuhan)
5. Generate → extract → buka di IntelliJ sebagai **Maven project**.

### Cara B — IntelliJ Ultimate

`New Project → Spring Boot` → wizard yang sama persis, dependency bisa diklik.

### Cara C — cek versi terbaru via IDE

Spring Boot rilis sering. Cek di https://spring.io/projects/spring-boot. Untuk belajar, **ambil versi stabil terbaru**, tapi project ini pakai **3.2.5** biar konsisten.

> **Konvensi versi:**
> - `GA` (General Availability) = stabil. ✅
> - `SNAPSHOT` = ongoing, bisa berubah. ❌ (kecuali tahu kenapa)
> - `M1/M2/RC` = pre-release. Hati-hati.

---

## 3. Maven & `pom.xml` — detak jantung project

`pom.xml` (Project Object Model) = deklarasi "apa yang dibutuhkan project". Maven baca ini → resolve dependency → compile.

Struktur `pom.xml` project-mu (versi ringkas):

```xml
<parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.2.5</version/>          <!-- pom induk: atur versi SEMUA library Spring -->
</parent>

<groupId>com.smbc</groupId>
<artifactId>banking</artifactId>
<version>0.0.1-SNAPSHOT</version>      <!-- SNAPSHOT = belum rilis stabil -->

<properties>
    <java.version>17</java.version>     <!-- override versi Java default parent -->
    <jjwt.version>0.12.5</jjwt.version> <!-- variabel, dipakai di bawah -->
</properties>

<dependencies>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-web</artifactId>
        <!-- TIDAK ADA <version>! Di-atur oleh parent. -->
    </dependency>
    ...
</dependencies>
```

### Kenapa dependency starter **tidak ada `<version>`**?

Karena `spring-boot-starter-parent` punya `<dependencyManagement>` yang udah fix versi yang saling kompatibel. Ini menghindari *"dependency hell"* (library A minta Spring 6.0, library B minta 6.1, crash).

> Aturan: **untuk dependency yang sudah dikelola Spring Boot parent, JANGAN tulis `<version>`.** Tapi untuk library pihak ketika (Twilio, jjwt) yang nggak ada di parent → tulis versi di `<properties>` lalu referensikan.

### Scope dependency

| Scope | Arti | Contoh di project-mu |
|---|---|---|
| `compile` (default) | Selalu ada | `spring-boot-starter-web` |
| `runtime` | tidak butuh saat compile, tapi butuh saat jalan | driver DB (`mysql-connector-j`, `h2`), `jjwt-impl` |
| `test` | cuma saat running test | `spring-boot-starter-test` |
| `provided` | ada di runtime environment, jangan dibungkus | (mis. servlet API di deploy ke container) |
| `optional` | ada kalau consumer mau; otomatis nggak ikut transitif | **Lombok** → `optional=true` (nggak maksa project lain yang depend pada-mu untuk pakai Lombok) |

### Perintah Maven yang sering

```bash
mvn clean              # hapus folder target/
mvn compile            # compile main
mvn test               # run test
mvn package            # compile + test + bungkus jadi .jar
mvn install            # package + pasang ke local repo (~/.m2)
mvn spring-boot:run    # jalankan aplikasi langsung (tanpa bungkus)
mvn dependency:tree    # lihat pohon dependency (debug konflik versi)
mvn clean test -Dtest=AccountUnitTest   # run 1 test class aja
```

**Di IntelliJ:** panel Maven di sisi kanan → semua perintah di atas ada di grafik UI. Atau buka **Maven tool window → Lifecycle**.

> **Reload Maven** setiap habis ubah `pom.xml`! Panel Maven → tombol lingkaran panah (Refresh). Kalau lupa, dependency baru nggak ke-detect.

### Cara menambah dependency baru (misal mau tambah `spring-boot-starter-actuator`)

1. Cari di https://mvnrepository.com (ketik nama → salin blok `<dependency>`).
2. Tempel ke `<dependencies>` di `pom.xml`. Untuk yang dikelola Spring Boot, **jangan** kasih `<version>`.
3. **Reload Maven**.
4. IntelliJ: `Alt + Insert` di editor `pom.xml` → Generate → Dependency → cari langsung. 🔥

---

## 4. Struktur folder & package — kenapa begini?

```
backend/
├── pom.xml
└── src/
    ├── main/
    │   ├── java/com/smbc/banking/
    │   │   ├── BankingApplication.java      ← root, @SpringBootApplication
    │   │   ├── config/        ← @Configuration, bean global (Security, Redis, Jackson...)
    │   │   ├── controller/    ← @RestController, endpoint HTTP
    │   │   ├── dto/           ← Data Transfer Object (request/response)
    │   │   │   ├── request/
    │   │   │   └── response/
    │   │   ├── entity/        ← @Entity, mapping tabel DB
    │   │   ├── enums/         ← enum (AccountType, TransactionStatus...)
    │   │   ├── exception/     ← exception custom + @ControllerAdvice
    │   │   ├── repository/    ← interface extends JpaRepository
    │   │   ├── security/      ← JWT, filter, UserDetailsService
    │   │   ├── service/       ← @Service, logic bisnis
    │   │   └── util/          ← helper murni
    │   └── resources/
    │       └── application.yml
    └── test/
        └── java/com/smbc/banking/...
```

### Layered architecture — aliran data

```
HTTP request
   │
   ▼
Controller   (validasi input, panggil service, bungkus response)
   │
   ▼
Service      (logic bisnis, @Transactional — OTAK aplikasi)
   │
   ▼
Repository   (akses DB, interface)
   │
   ▼
Entity       (baris tabel)
```

**Aturan emas:**
- **Controller jangan nulis logic bisnis.** Cuma: terima request, validasi `@Valid`, panggil service, bungkus ke `ApiResponse`.
- **Service jangan tahu soal HTTP.** Jangan return `ResponseEntity` dari service. Service lempar exception; controller / `@ControllerAdvice` yang translate ke HTTP status.
- **Repository jangan tahu soal bisnis.** Cuma query data.
- **Entity JANGAN di-return langsung ke client.** Selalu map ke DTO (alasan: field sensitif, bentuk response beda, hindari lazy-load serialization bug).

> Kenapa project-mu bikin `dto/request` & `dto/response` terpisah? Karena input (apa user kirim) ≠ output (apa server balikin). `LoginRequest` beda banget sama `AuthResponse`. Pemisahan = kejelasan kontrak API.

---

## 5. Stereotype annotation & Dependency Injection

Spring itu **container** yang kelola **bean** (object yang Spring bikinin dan inject). Tandai class dengan stereotype:

| Annotation | Maksud | Contoh di project-mu |
|---|---|---|
| `@Component` | bean generic | util/helper |
| `@Service` | bean untuk logic bisnis | `TransferService` |
| `@Repository` | bean untuk akses data (Spring translate exception DB → `DataAccessException`) | `AccountRepository` |
| `@Controller` | handler MVC (return view) | (jarang dipakai buat API) |
| `@RestController` | `@Controller` + `@ResponseBody` (return JSON) | `AccountController` |
| `@Configuration` | class yang berisi `@Bean` method | `SecurityConfig`, `JacksonConfig` |
| `@Bean` | method di `@Configuration` yang hasilnya jadi bean | `@Bean PasswordEncoder ...` |

### Dependency Injection — 3 cara, mana yang benar?

```java
// ❌ Field injection —JELEK. Susah test, bikin coupling tersembunyi.
@Service
public class TransferService {
    @Autowired
    private AccountRepository accountRepository;
}

// ⚠️ Setter injection — jarang dipakai, hanya untuk dependency opsional.

// ✅ Constructor injection —BEST PRACTICE. Apa yang dipakai project-mu.
@Service
@RequiredArgsConstructor   // Lombok: auto-bikin constructor untuk semua field `final`
public class TransferService {
    private final AccountRepository accountRepository;
    private final OtpService otpService;
    // ...
}
```

**Kenapa constructor injection lebih baik?**
1. **Immutable** — field `final`, nggak bisa diganti setelah construct. Aman.
2. **Testable** — saat unit test, tinggal `new TransferService(mockRepo, mockOtp)`. Nggak butuh Spring.
3. **Explicit** — dependency kelihatan jelas di constructor. Kalau constructor punya 8 parameter → *code smell* bahwa class terlalu besar.
4. Spring **sejak 4.3** otomatis inject via constructor tunggal → bahkan nggak perlu `@Autowired`.

> `@RequiredArgsConstructor` (Lombok) = jimat. Project-mu pakai ini di **semua** service. Wajib hafal.

---

## 6. Konfigurasi: `application.yml` & Profiles

### `application.yml` vs `.properties`

`yml` hierarkis & lebih bersih. Project-mu pakai `yml`. Contoh:

```yaml
spring:
  application:
    name: smbc-banking
  profiles:
    active: local              # profile yang aktif default
  datasource:
    url: jdbc:h2:mem:banking
```

Equivalent `.properties`:
```properties
spring.application.name=smbc-banking
spring.profiles.active=local
spring.datasource.url=jdbc:h2:mem:banking
```

### Profiles — beda config per environment

Spring pisah config berdasarkan profile. Lihat `application.yml` project-mu:

```yaml
# default (semua environment)
spring:
  data:
    redis:
      host: ${REDIS_HOST:localhost}   # baca env var, fallback "localhost"
```

```yaml
---
spring:
  config:
    activate:
      on-profile: local              # blok ini cuma aktif saat profile=local
  datasource:
    url: jdbc:h2:mem:banking          # local: database in-memory
```

```yaml
---
spring:
  config:
    activate:
      on-profile: mysql              # blok ini saat profile=mysql
  datasource:
    url: jdbc:mysql://...            # mysql: database beneran
```

Cara aktivasi profile:

| Cara | Contoh |
|---|---|
| Di `application.yml` | `spring.profiles.active: local` |
| Environment variable | `SPRING_PROFILES_ACTIVE=mysql` |
| CLI arg | `java -jar app.jar --spring.profiles.active=mysql` |
| IntelliJ Run Config | tab **Active profiles:** → `mysql` |

> `${VAR:default}` artinya: baca env var `VAR`, kalau nggak ada pakai `default`. Ini cara eksternalisasi secret tanpa hardcode. Lihat `${JWT_SECRET:change-me...}` di project-mu — fallback itu cuma buat dev, **production WAJIB set env var** asli.

### Cara baca config di kode

```java
// Cara 1: @Value — untuk nilai tunggal. (dipakai project-mu)
@Value("${app.otp.expose-in-response:false}")
private boolean exposeOtpInResponse;

// Cara 2: @ConfigurationProperties — untuk grup nilai (lebih rapi kalau banyak).
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProps(String secret, long expirationMs) {}
```

> Aturan: kalau cuma 1–2 field → `@Value`. Kalau grup (JWT config, Twilio config) → bikin `@ConfigurationProperties` record + `@EnableConfigurationProperties`.

---

## 7. Dev workflow harian

### Run aplikasi

- **IntelliJ:** klik ▶️ di samping `BankingApplication.main()`, atau Run Config `BankingApplication`.
- **Maven:** `mvn spring-boot:run` (di folder `backend/`).
- **CLI:** `mvn clean package` → `java -jar target/banking-0.0.1-SNAPSHOT.jar`.

### Spring Boot DevTools (hot reload)

Tambah dependency (project-mu belum, optional):
```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-devtools</artifactId>
    <scope>runtime</scope>
    <optional>true</optional>
</dependency>
```
Efek: saat ubah class → auto-restart app (cepat, ~1–2 dtk). **Jangan masuk production** otomatis (sudah `optional`, `runtime`).

### Tool bantu selama develop

| Tool | URL | Gunanya |
|---|---|---|
| **H2 Console** | http://localhost:8080/h2-console | Lihat isi DB in-memory (local profile). JDBC URL = `jdbc:h2:mem:banking`. |
| **Swagger UI / OpenAPI** | http://localhost:8080/swagger-ui.html | Lihat semua endpoint + coba langsung. Dari `springdoc-openapi`. |
| **Actuator** (kalau ditambah) | http://localhost:8080/actuator/health | Health check, metrics. Wajib untuk production monitoring. |

### Tips restart cepat

- IntelliJ: **Settings → Build → Compiler → Build project automatically**.
- Lalu `Ctrl+Shift+A` → cari **Registry** → `compiler.automake.allow.when.app.running` = true (di versi baru ada di Settings → Advanced Settings).
- Dengan DevTools + auto-build: simpan file → app restart sendiri.

---

## 8. Cheat annotation yang sering muncul

| Annotation | Fungsi |
|---|---|
| `@SpringBootApplication` | entry point (lihat §1) |
| `@RestController` | API endpoint, return JSON |
| `@RequestMapping` / `@GetMapping` / `@PostMapping` | mapping URL |
| `@PathVariable` | ambil dari URL `/users/{id}` |
| `@RequestParam` | ambil dari query `?page=1` |
| `@RequestBody` | ambil dari body JSON → DTO |
| `@Valid` | validasi DTO (butuh `spring-boot-starter-validation`) |
| `@Service` / `@Repository` / `@Component` | stereotype bean |
| `@Autowired` | inject (lebih baik pakai constructor) |
| `@Configuration` + `@Bean` | definisikan bean manual |
| `@Value` | baca 1 nilai config |
| `@ConfigurationProperties` | baca grup config |
| `@Transactional` | bungkus method dalam DB transaction (detail di dokumen Production) |
| `@Profile("local")` | bean/config cuma aktif di profile tertentu |
| `@Slf4j` | (Lombok) auto-bikin `log` field |
| `@RequiredArgsConstructor` | (Lombok) constructor injection |

---

## 9. Pitfall pemula yang sering kejatuhan

1. **`BankingApplication` nggak di root package** → `@ComponentScan` melewatkan bean. Gejala: `NoSuchBeanDefinitionException`.
2. **Lupa reload Maven** setelah tambah dependency → class baru not found.
3. **Inject field dengan `@Autowired`** → susah test + mutable. Selalu constructor injection.
4. **Hardcode secret di `application.yml`** → bocor ke git. Pakai `${ENV_VAR:default}`.
5. **Return entity langsung dari controller** → lazy-load trigger serialization exception + bocor field sensitif. Selalu map ke DTO.
6. **`ddl-auto: create-drop` di production** → tabel di-drop tiap restart! Project-mu dengan benar batasi ini cuma di profile `local`, dan pakai `validate` untuk `mysql`/`mssql`.
7. **`open-in-view: true`** → anti-pattern (view layer bisa buka transaction). Project-mu udah set `false`. Pertahankan.

---

> Lanjut ke **[spring-boot-production.md](./spring-boot-production.md)** untuk hal sensitif: uang, transaksi, locking, idempotency, security, testing.
