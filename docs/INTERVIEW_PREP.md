# INTERVIEW PREP — SMBC Full Stack Developer

Interview: Senin 6 Juli 2026 · 15.00–16.00 WIB · MS Teams

## Rencana Belajar 3 Hari (realistis untuk 0-Java)

### Hari 1 (Jumat 3 Juli) — Konsep + Baca kode
- Pagi (2 jam): baca `docs/JAVA_CHEATSHEET.md`. Fokus:
  - Class, interface, generics, `final`, `enum`, `record`
  - Exception (checked vs unchecked)
  - Collections (`List`, `Map`, `Optional`)
  - `Stream API` — mirip array method di JS (`.map`, `.filter`, `.collect`)
- Siang (2 jam): baca `docs/SPRING_CHEATSHEET.md`. Fokus:
  - Dependency Injection (`@Autowired` / constructor injection)
  - Stereotype: `@Component` `@Service` `@Repository` `@Controller` `@RestController`
  - `@Transactional`
- Malam (2 jam): baca file di `backend/src/main/java/com/smbc/banking/` sambil sambil buka VS Code.
  - Mulai dari `entity/User.java` → `repository/UserRepository.java` → `service/AuthService.java` → `controller/AuthController.java`.
  - Ikuti alur "register user" dari HTTP → controller → service → repository → DB.

### Hari 2 (Sabtu 4 Juli) — Praktek jalankan
- Pagi: install Java 17 + Maven. Jalankan `mvn spring-boot:run` di `backend/`.
- Coba semua endpoint di Swagger UI (http://localhost:8080/swagger-ui.html).
- Buka H2 console, lihat isi table `users`, `accounts`, `transactions`.
- Modifikasi kecil: tambah endpoint `GET /api/accounts/count` yang balikin jumlah rekening user login. Ini latihan controller + service + repository sekaligus.

### Hari 3 (Minggu 5 Juli) — Interview prep
- Latihan jawab Q&A di bawah. Rekam suara kamu jawab, dengar ulang.
- Jalankan frontend Next.js, coba flow transfer end-to-end.
- Siapkan 2–3 pertanyaan buat interviewer.

### Senin 6 Juli — Pagi hari
- Baca ulang **BANKING_CONCEPTS.md** (30 menit).
- Segelas kopi, senyum, tarik napas. Kamu udah punya kode & mental model, sisanya soal jujur.

---

## Q&A Yang Sangat Mungkin Ditanya

### A. Tentang Latar Belakang Kamu

**Q: Kamu latar Node.js ya, kenapa mau switch ke Java?**
Jawab jujur: "Saya melihat Java dominan di industri perbankan Indonesia karena ekosistem enterprise-nya matang (Spring, JPA, tooling). Saya sudah paham konsep OOP dari Node/TypeScript, jadi transisinya adalah belajar sintaks Java + framework Spring, bukan konsep dasarnya. Untuk membuktikan, saya sudah bikin sample project banking pakai Spring Boot yang mengcover flow transfer + JWT + JPA."

**Q: Apa yang kamu tahu tentang Spring Boot?**
"Spring Boot itu 'opinionated framework' di atas Spring — memberi default config (embedded Tomcat, auto-config, starter POMs) sehingga kita bisa langsung fokus ke business logic. Konsep intinya: **Dependency Injection** (IoC container manage lifecycle bean), **AOP** (mis. `@Transactional` implementasi via proxy), dan **auto-configuration** berdasarkan classpath."

### B. Java Fundamental

**Q: Bedanya `==` sama `.equals()`?**
"`==` bandingkan reference (alamat memory), `.equals()` bandingkan konten object. Untuk `String`, harus pakai `.equals()`. Contoh:
```java
String a = new String("hello");
String b = new String("hello");
a == b        // false — beda object
a.equals(b)   // true  — konten sama
```"

**Q: `ArrayList` vs `LinkedList`?**
"`ArrayList` pakai array dinamis; akses index O(1), tapi insert di tengah O(n). `LinkedList` doubly-linked list; insert/delete di ujung cepat, tapi akses index O(n). Di praktik, hampir selalu `ArrayList`, kecuali kamu pakai `Queue`/`Deque` API."

**Q: Checked vs Unchecked exception?**
"`Checked` (extends `Exception`) wajib di-`catch` atau di-`throws` — mis. `IOException`. `Unchecked` (extends `RuntimeException`) tidak wajib — mis. `NullPointerException`, `IllegalArgumentException`. Spring `@Transactional` default hanya rollback untuk unchecked; kalau butuh rollback untuk checked, pakai `@Transactional(rollbackFor = Exception.class)`."

**Q: `Optional` — kapan pakainya?**
"Sebagai return type dari method yang mungkin tidak ada nilainya, contoh `repository.findByEmail(email)` → `Optional<User>`. Menghindari `NullPointerException`. JANGAN pakai `Optional` sebagai field entity atau parameter method."

**Q: Apa itu Stream API?**
"Fluent API untuk operasi collection: `stream()`, `.filter()`, `.map()`, `.collect()`. Mirip `.map`/`.filter` di JS tapi lazy. Contoh dari kode kita:
```java
accountRepository.findByUserId(userId).stream()
    .map(AccountResponse::from)
    .toList();
```"

### C. Spring / JPA

**Q: Apa itu Dependency Injection? Bedanya dengan `new`?**
"DI = object bergantung pada abstraksi, bukan bikin sendiri pakai `new`. Spring container yang bikin & pass instance. Manfaatnya: mudah test (bisa mock), loose coupling. Style yang direkomendasikan: **constructor injection**, karena field jadi bisa `final`, dan class tidak bisa dibuat tanpa dependency (fail-fast)."

**Q: `@Component` vs `@Service` vs `@Repository`?**
"Semua nempel di IoC container. Bedanya cuma intent: `@Service` untuk business logic, `@Repository` untuk data access (bonus: auto-translate exception JPA jadi `DataAccessException` Spring), `@Controller` untuk MVC, `@RestController` = `@Controller` + `@ResponseBody`."

**Q: `@Transactional` — cara kerjanya?**
"Spring bikin proxy di sekeliling bean. Saat method dipanggil, proxy start transaksi (buka koneksi DB), commit kalau method selesai normal, rollback kalau ada RuntimeException. Karena implementasinya proxy, ada gotcha:
1. **Self-invocation tidak jalan** — kalau method A di class yang sama panggil method B `@Transactional`, proxy dilewati.
2. **Method harus `public`** — proxy hanya intercept public.
3. **Default rollback untuk unchecked exception saja.**"

**Q: JPA lazy vs eager fetch?**
"`LAZY` = data relasi tidak diambil sampai kita akses (SQL kedua). `EAGER` = ikut ambil di query awal (JOIN). Default OneToMany = LAZY, ManyToOne = EAGER. Best practice: **selalu LAZY**, pakai `JOIN FETCH` di query kalau memang butuh ikut. Bahaya EAGER: bikin `N+1 query problem`."

**Q: N+1 query — apa itu, cara fix-nya?**
"Kita ambil `List<User>` (1 query) → tiap user kita akses `user.getAccounts()` (N query lagi). Total N+1. Fix: pakai `@Query` dengan `JOIN FETCH` atau `@EntityGraph`."

**Q: Optimistic vs Pessimistic locking?**
"Pessimistic: `SELECT ... FOR UPDATE`, lock row di DB. Aman tapi bisa deadlock. Optimistic: pakai kolom `@Version`, saat update cek versi. Kalau versi berubah → `OptimisticLockException`, harus retry. Untuk transfer bank, kita pakai pessimistic + lock ordering (account_number terkecil dulu) supaya tidak deadlock."

### D. Banking-specific

**Q: Kenapa saldo pakai `BigDecimal`, bukan `double`?**
"Karena `double` (IEEE-754) tidak eksak untuk desimal. `0.1 + 0.2 = 0.30000000000000004`. Untuk uang itu berarti hilang/nambah receh — fatal. `BigDecimal` arbitrary precision, kita bisa set scale dan rounding rule."

**Q: Bagaimana kamu bikin transfer aman?**
"Empat pilar:
1. **Atomic** — semua langkah (debit, credit, insert ledger) dalam satu `@Transactional`. Kalau gagal, rollback penuh.
2. **Isolation** — pakai pessimistic lock (`SELECT FOR UPDATE`) supaya dua request bersamaan tidak baca saldo lama.
3. **Idempotency** — client generate `idempotencyKey` (UUID). Server cek sebelum eksekusi; kalau sudah ada, return hasil lama.
4. **Audit trail** — insert row di ledger + audit_log. Ledger append-only, jangan pernah DELETE."

**Q: OTP flow?**
"Server generate 6 digit acak, simpan di Redis dengan TTL 5 menit (di demo pakai in-memory map), kirim via Twilio SMS. User submit OTP → server verify + hapus (one-shot). Rate-limit: max 3 OTP / 5 menit per nomor."

**Q: JWT — bagaimana logout kalau stateless?**
"Beberapa opsi:
1. Short-lived access token (mis. 15 menit) + refresh token yang disimpan server.
2. Simpan JWT id (`jti`) ke blacklist Redis saat logout, dicek di filter.
Kalau security ketat (banking), biasanya combined: JWT access token pendek + refresh token di HttpOnly cookie + server session buat sensitive action."

**Q: Kalau ada request duplikat karena network flaky, bagaimana?**
"Idempotency key. Client generate UUID sebelum request. Server simpan hasil pertama by key. Request kedua dengan key sama → return hasil pertama, TIDAK proses ulang. Contoh di `TransferService.execute`."

### E. Frontend/Fullstack

**Q: Kenapa Next.js, bukan CRA/plain React?**
"Next.js kasih SSR/SSG out-of-the-box, App Router (React Server Components), routing berbasis file, image/font optimization, dan bundling production-ready. Untuk aplikasi banking dengan SEO minim tapi butuh perf & DX baik, Next.js pilihan aman."

**Q: Bagaimana kirim JWT dari FE ke BE?**
"Header `Authorization: Bearer <token>`. Simpan token di... trade-off: `localStorage` (rentan XSS) vs `HttpOnly cookie` (rentan CSRF, tapi bisa dimitigasi dengan SameSite=strict + CSRF token). Untuk banking, lebih aman HttpOnly cookie."

**Q: CORS — kenapa perlu?**
"Browser blokir request cross-origin secara default. Server harus set `Access-Control-Allow-Origin`. Di demo, `SecurityConfig.corsConfigurationSource()` mengizinkan `http://localhost:3000`."

---

## Pertanyaan yang Kamu Tanyakan ke Interviewer

Bikin kesan proaktif + kamu peduli role-nya:

1. "Untuk posisi ini, seberapa besar porsi backend Java vs frontend React? Apakah ada spesialisasi (mis. tim payment/loan/CRM)?"
2. "Tim menggunakan monolith atau microservices? Kalau microservices, komunikasinya sync (REST/gRPC) atau async (Kafka)?"
3. "Bagaimana proses code review dan CI/CD di tim?"
4. "Apakah tim aktif mengadopsi tech baru (mis. Java 21 virtual threads) atau lebih konservatif?"
5. "Apa tantangan utama tim saat ini yang saya bisa bantu selesaikan?"

---

## Kalau Ditanya "Explain your project"

Formula (30 detik):
1. **Problem**: aplikasi banking demo dengan flow transfer aman.
2. **Stack**: Spring Boot + JPA + JWT + Twilio, Next.js FE.
3. **Highlight**: transfer service pakai `@Transactional` + pessimistic lock + idempotency + double-entry ledger. OTP via Twilio SMS. Audit log async.
4. **What I learned**: konsep locking, kenapa BigDecimal untuk uang, gimana Spring Security filter chain bekerja.

Kalau interviewer minta live code, ajak buka file `TransferService.java` — tunjukkan lock ordering + idempotency check + `@Transactional`.

---

## Yang JANGAN Kamu Bilang

- "Saya baru belajar Java 3 hari" → mereka tahu kamu latar Node dari CV, tapi framing-lah sebagai "transisi terstruktur", bukan pemula panik.
- "Saya belum pernah pakai Spring" → ganti dengan "saya sudah build sample project pakai Spring Boot untuk memahami DI, JPA, dan Security".
- Overclaim expertise. Kalau ditanya hal yang kamu tidak tahu, bilang: "Belum pernah pakai langsung, tapi konsepnya X — saya akan pelajari lebih dalam."
