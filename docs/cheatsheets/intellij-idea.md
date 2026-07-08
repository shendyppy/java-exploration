# Cheatsheet — IntelliJ IDEA (untuk Java + Spring Boot)

> Target: kamu pakai **Windows** (keymap default `IntelliJ IDEA`/Windows).
> Kalau pakai Mac, ganti `Ctrl` → `Cmd (⌘)`, `Alt` → `Option (⌥)`, kecuali yang tertulis lain.
> Prinsip utama: **tangan tetap di keyboard, jangan seret mouse.** Makin sedikit context-switch, makin cepat nulis kode.

---

## 0. Setup awal yang WAJIB sekali dihidupkan

Buka **Settings →** (`Ctrl + Alt + S`):

| Setting | Lokasi | Kenapa |
|---|---|---|
| **Enable annotation processing** | Build, Execution, Deployment → Compiler → Annotation Processors | Tanpa ini **Lombok** (`@Getter`, `@Builder`, dll) tidak ke-generate → error merah di semua entity-mu. |
| **Auto-import** (Add unambiguous imports + Optimize imports on the fly) | Editor → General → Auto Import | `Ctrl+Shift+O` otomatis; nggak perlu ketik `import` manual. |
| **Build project automatically** | Build... → Compiler | Re-compile cepat saat save. |
| **Delegate IDE build/run actions to Maven** (opsional) | Build... → Build Tools → Maven → Runner | Berguna kalau ada plugin Maven yang harus jalan pre-build. Default-nya biarkan IntelliJ compile (lebih cepat). |
| **Thread concurrency** / Debug async | Build... → Debugger → Async Stacktraces | Penting buat nge-trace `@Async` (misal kirim OTP Twilio di project-mu). |

**Plugins wajib install** (`Ctrl + Alt + S` → Plugins → Marketplace):

- **Lombok** — TANPA ini semua entity/service-mu error (lihat `Account.java`, penuh `@Getter @Builder`).
- **Spring Boot / Spring Initializr** — biasanya udah bundel di Ultimate.
- **EnvFile** — kalau mau load `.env` ke Run Configuration (berguna buat `JWT_SECRET`, `DB_PASS`).
- **.ignore** — manajemen `.gitignore` rapi (project-mu udah punya).
- **Key Promoter X** — 🔥 **PLUGIN PALING PENTING BUAT BELAJAR.** Tiap kamu klik pakai mouse, dia ngasih tau shortcut-nya apa. Pakai ini 1 minggu, kamu hapal shortcut.
- **Rainbow Brackets** (opsional, estetika) — biar kurung `)))))` gampang dibaca.

---

## 1. Navigasi — "ke mana saja tanpa mouse"

| Shortcut | Aksi | Catatan |
|---|---|---|
| `Shift Shift` | **Search Everywhere** (file, class, action, setting, symbol) | Paling sering dipakai. Ketik aja apa pun. |
| `Ctrl + N` | Go to → **Class** | Cari `TransferService` langsung. |
| `Ctrl + Shift + N` | Go to → **File** | Cari `application.yml`, `pom.xml`. |
| `Ctrl + Alt + Shift + N` | Go to → **Symbol** (method/field) | Langsung ke method `execute()`. |
| `Ctrl + E` | **Recent Files** (popup) | Balik ke file yang barusan dibuka. |
| `Ctrl + Shift + E` | **Recent Locations** (dengan preview kode) | "di baris mana aku tadi edit?" |
| `Ctrl + Shift + Backspace` | Lompat ke **lokasi edit terakhir** | Sering banget dipakai. |
| `Ctrl + B` atau `Ctrl + Click` | Go to **Declaration** | Dari `accountRepository` → ke class-nya. |
| `Ctrl + Alt + B` | Go to **Implementation** | Dari interface `OtpStore` → `RedisOtpStore` / `InMemoryOtpStore`. 🔥 krusial buat project-mu yang banyak interface. |
| `Ctrl + U` | Go to **super** (method/class) | Kebalikan dari atas. |
| `Alt + F7` | **Find Usages** | "method `debit()` dipanggil di mana aja?" |
| `Ctrl + Alt + F7` | Find Usages (popup inline) | Versi ringan. |
| `Ctrl + F12` | **File structure** popup | Daftar method di file ini → ketik untuk filter. |
| `Alt + ← / →` | Pindah **tab** editor | |
| `Ctrl + Shift + F` | **Find in Files** (semua project) | Cari string `expose-in-response` di seluruh repo. |
| `Ctrl + Shift + R` | **Replace in Files** | Hati-hati, sifatnya global. |
| `F2` / `Shift + F2` | Lompat ke **error/peringatan berikutnya** | Fix error tanpa mouse. |
| `Alt + Home` | Focus **Project view** (navbar file) | |

> Tip: kalau `Ctrl + Alt + ←` (navigate back) malah muter layar, itu konflik sama shortcut GPU Intel/NVIDIA. Remap di Settings atau pakai `Ctrl + Shift + Backspace`.

---

## 2. Nulis kode cepat — Completion & Live Template

| Shortcut | Aksi |
|---|---|
| `Ctrl + Space` | **Basic completion** (variabel, method, class) |
| `Ctrl + Shift + Space` | **Smart completion** (hanya yang cocok dengan tipe yang diharapkan) — 🔥 |
| `Alt + Enter` | **Intention / Quick Fix** (lampu merah) — paling kuat. Saran: extract method, inject field, fix import, bikin constructor, dll. |
| `Ctrl + Shift + Enter` | **Complete statement** — auto tutup kurung + pindah ke baris baru |
| `Ctrl + Alt + L` | **Reformat code** (sesuai code style) |
| `Ctrl + Alt + O` | **Optimize imports** (buang import nggak dipakai) |
| `Ctrl + Alt + I` | Auto-indent baris terpilih |
| `Ctrl + D` | Duplikat baris |
| `Ctrl + Y` | Hapus baris (hapus baris, bukan redo) |
| `Ctrl + W` / `Ctrl + Shift + W` | **Perluas / ciutkan seleksi** (selection widening) |
| `Ctrl + /` | Comment/uncomment baris |
| `Ctrl + Shift + /` | Comment/uncomment blok |
| `Alt + Insert` | **Generate** (constructor, getter/setter, equals, toString, test) |
| `Ctrl + Alt + T` | **Surround with** (if, try-catch, for) |
| `Ctrl + J` | Sisipkan **live template** |

**Live template** yang sering dipakai (ketik lalu `Tab`):

| Singkatan | Jadi |
|---|---|
| `sout` | `System.out.println();` |
| `soutv` | print + nama variabel |
| `psvm` / `main` | `public static void main(String[] args)` |
| `fori` | loop `for` biasa |
| `iter` / `itco` / `itin` | for-each (collection / iterator) |
| `ifn` / `inn` | `if (x == null)` / `if (x != null)` |
| `thr` | `throw new` |
| `list` / `list5` | `new ArrayList<>()` |

**Postfix completion** — ketik variabel lalu `.` :

```
account.         → pilih:
  .var           → Account account = account;       (extract variable instan)
  .if            → if (account) { ... }
  .for           → for (var x : account) { ... }
  .notnull       → if (account != null) { ... }
  .sout          → System.out.println(account);
  .return        → return account;
```

---

## 3. Refactor — aman & cepat

| Shortcut | Aksi |
|---|---|
| `Shift + F6` | **Rename** (variabel, method, file — otomatis update semua referensi) |
| `Ctrl + Alt + V` | **Extract Variable** |
| `Ctrl + Alt + F` | **Extract Field** |
| `Ctrl + Alt + P` | **Extract Parameter** |
| `Ctrl + Alt + M` | **Extract Method** (blok kode → method baru) — 🔥 |
| `Ctrl + Alt + N` | **Inline** (kebalikan extract; gabung balik) |
| `F5` / `F6` | Copy / **Move** class ke package lain |
| `Ctrl + Alt + Shift + T` | **Refactor This...** (menu semua opsi) |

> Refactor di IntelliJ itu **safe** — dia cek semua impact dulu. Aman dipakai harian. Tapi tetap **commit dulu** sebelum refactor besar supaya bisa undo via git.

---

## 4. Run & Debug — tempat energi terbesar tercurah

| Shortcut | Aksi |
|---|---|
| `Shift + F10` | **Run** konfigurasi terakhir |
| `Shift + F9` | **Debug** |
| `Ctrl + Shift + F10` | Run konteks (method test / kelas yang sedang dibuka) |
| `Ctrl + F8` | **Toggle breakpoint** di baris |
| `Ctrl + Shift + F8` | Lihat semua breakpoint |
| `F8` | **Step Over** (jalankan baris, masuk ke method = tidak) |
| `F7` | **Step Into** (masuk ke dalam method) |
| `Shift + F8` | **Step Out** (keluar dari method) |
| `F9` | **Resume** (lanjut sampai breakpoint berikutnya) |
| `Alt + F8` | **Evaluate Expression** — jalankan kode ad-hoc saat debugging 🔥 |
| `Alt + F9` | Run to cursor |

### Fitur debug yang sering kelupaan (tapi powerful)

1. **Conditional breakpoint** — klik kanan breakpoint merah → isi `Condition`.
   Contoh: `accountNumber.equals("1111")` → baru pause. Berguna banget saat loop ribuan data.
2. **Evaluate Expression** (`Alt + F8`) — pause di tengah transfer, lalu ketik:
   `sender.getBalance().add(new BigDecimal("5000"))` → lihat hasil tanpa ubah kode.
3. **Drop Frame** (tombol di toolbar debug) — "mundur" ke method sebelumnya, seolah belum jalan. Berguna saat kelewatan.
4. **Watches** — panel di samping Variables → tambah ekspresi yang ingin dipantau terus.
5. **Exception Breakpoint** (`Ctrl + Shift + F8` → + → Java Exception) → pause saat exception tertentu dilempar, di mana pun. 🔥 buat investigasi bug.

---

## 5. Tooling khusus Spring Boot

> Catatan: beberapa butuh **IntelliJ Ultimate**. Kalau Community, pakai alternatif yang disebut.

| Fitur | Lokasi / Akses | Gunanya |
|---|---|---|
| **Spring Initializr** | New Project → Spring Boot | Bikin project baru langsung pilih dependency. |
| **Endpoints** tool window | View → Tool Windows → Endpoints | Daftar semua `@RestController` endpoint di project-mu (AccountController, TransferController, dll). Klik → lompat ke kode. |
| **HTTP Client** (`.http`) | Bikin file `*.http` | 🔥 **Pengganti Postman.** Simpan di repo, version-controlled. Lihat contoh di bawah. |
| **Database tool window** | View → Tool Windows → Database | Konek ke H2 (local-mu) / MySQL / MSSQL. Lihat tabel, isi data, run SQL. |
| **application.yml completion** | buka `application.yml` | Auto-complete `app.jwt.secret`, `spring.datasource.url`, dll. Hover = lihat dokumentasi property. |
| **Run Dashboard / Services** | View → Tool Windows → Services | Kalau banyak aplikasi/microservice, kelola semua Run Config di satu tempat. |

### Contoh file HTTP Client (`docs/api/auth.http`)

```http
### Register
POST http://localhost:8080/api/auth/register
Content-Type: application/json

{
  "email": "shendy@example.com",
  "password": "Password123!",
  "fullName": "Shendy"
}

### Login — simpan token ke variabel
POST http://localhost:8080/api/auth/login
Content-Type: application/json

{
  "email": "shendy@example.com",
  "password": "Password123!"
}

> {%
  client.global.set("authToken", response.body.data.accessToken);
%}

### Transfer (pakai token)
POST http://localhost:8080/api/transfers
Authorization: Bearer {{authToken}}
Content-Type: application/json

{
  "fromAccountNumber": "1111",
  "toAccountNumber": "2222",
  "amount": 50000,
  "otp": "123456",
  "idempotencyKey": "order-{{$uuid}}"
}
```

Klik tombol hijau ▶️ di samping tiap request → jalan. Variabel `{{authToken}}` otomatis dipakai request berikutnya. Ini **jauh** lebih baik daripada Postman untuk repo tim.

---

## 6. Fitur penyelamat (yang orang jarang tahu)

- **Local History** — klik kanan folder → Local History → Show History.
  IntelliJ nyimpan snapshot otomatis tiap beberapa menit. **Lifesaver** kalau kamu belum commit lalu kehapus. Lebih andal daripada Ctrl+Z.
- **Compare / Diff** — klik kanan file → Compare with clipboard / Compare with branch.
- **Scratch file** — `Shift Shift` → ketik "scratch" → pilih Java/SQL. File sementara buat coba-coba, nggak masuk repo.
- **Structural Search & Replace** (`Edit → Find → Replace Structurally`) — cari *pola* kode, bukan teks. Tingkat lanjut.
- **Productivity Guide** — menu **Help → Productivity Guide**. IntelliJ itung berapa kali shortcut hemat waktu buatmu. Fitting buat introspeksi.

---

## 7. Version Control (Git) di dalam IntelliJ

| Aksi | Cara |
|---|---|
| Commit | `Ctrl + K` |
| Push | `Ctrl + Shift + K` |
| Update / Pull | `Ctrl + T` |
| Lihat perubahan vs git | klik kanan → Git → Show Diff / Compare with Branch |
| Git history file | `Ctrl + Shift + G` (atau `Alt + \`` ) |
| Annotate (blame) | klik kanan nomor baris → Annotate with Git Blame |
| Stash / Branch popup | pojok kanan bawah (branch name) |
| Changelist | panel Commit — pisahkan perubahan jadi beberapa changelist |

> Set **"Before Commit"** di panel Commit: centang `Reformat code`, `Optimize imports`, `Analyze code`. Biar tiap commit kode rapi & dianalisis otomatis.

---

## 8. Daily ritual — yang bikin kamu cepat

1. Buka IntelliJ → langsung `Shift Shift` → ketik file yang mau dibuka. Jangan klik pohon folder.
2. Mau cari method di file? `Ctrl + F12`, ketik.
3. Error merah? tekan `Alt + Enter`, baca saran.
4. Mouse dipakai terlalu sering? **Key Promoter X** bakal nunjukin jalan pintas-nya.
5. Sebelum refactor besar → `Ctrl + K` commit dulu.
6. Debug bottleneck → pakai **conditional breakpoint** + **Evaluate Expression**.
7. Test API → pakai **`.http` file**, bukan Postman.

---

## 9. Troubleshooting cepat

| Gejala | Solusi |
|---|---|
| `@Getter`, `@Builder` error merah | Settings → Annotation Processors → **Enable annotation processing**. Pastikan plugin Lombok aktif. |
| Project aneh / index rusak | **File → Invalidate Caches / Restart** (obat terakhir). |
| Maven nggak sinkron | panel Maven (sisi kanan) → tombol **Reload** (lingkaran panah). |
| Run config hilang | pojok kanan atas → Edit Configurations → bikin ulang **Application**, main class = `com.smbc.banking.BankingApplication`. |
| Build lambat | Settings → Build → Compiler → centang **Build project automatically** + **Compile independent modules in parallel**. |
| Port 8080 dipakai | `application.yml` ubah `server.port`, atau matikan aplikasi lain. |

---

> **Ringkasan satu kalimat:** kalau kamu cuman hafal 5 shortcut di dokumen ini, pilih → `Shift Shift`, `Ctrl + B`, `Alt + Enter`, `Shift + F6`, `F2`. Sisanya pelan-pelan pakai **Key Promoter X** biar otomatis nempel.
