# Banking Concepts — Pokok yang Ditanya di Interview Bank

## 1. ACID

Setiap transaksi DB harus memenuhi:

- **A**tomicity: semua atau tidak sama sekali. Kalau debit sukses tapi credit gagal, keduanya harus rollback.
- **C**onsistency: DB berpindah dari valid state ke valid state. Constraint (foreign key, unique) tidak boleh dilanggar.
- **I**solation: transaksi paralel tidak saling mengganggu. Level: `READ_UNCOMMITTED`, `READ_COMMITTED` (default MySQL/MSSQL: sedikit beda), `REPEATABLE_READ`, `SERIALIZABLE`.
- **D**urability: kalau commit sukses, data pasti disimpan (di WAL/redo log).

Di Java Spring: `@Transactional` yang atur A/C/I. D urusan DB.

## 2. Double-entry Ledger

Prinsip akuntansi: setiap transaksi menghasilkan **minimal dua entri** dengan jumlah sama (debit sisi 1, kredit sisi 2). Total saldo sistem tidak berubah.

Di project ini: transfer 100rb dari A ke B menghasilkan:
- `TRANSFER_OUT` account A, amount 100rb, balance_after A
- `TRANSFER_IN`  account B, amount 100rb, balance_after B

Keduanya share `reference_id` yang sama.

**Kenapa ini penting?**
- Audit: bisa rekonsiliasi total saldo sistem.
- Recovery: kalau ada row missing, gampang detect (mismatched reference).
- Regulasi: OJK/PSAK mewajibkan pencatatan double-entry.

**Aturan emas**: **ledger append-only**. Kalau ada koreksi, insert row baru dengan status `REVERSED`, JANGAN update/delete row lama.

## 3. Concurrency & Locking

### Race condition klasik:
```
Waktu   User A                      User B
t0      SELECT balance = 100
t1                                  SELECT balance = 100
t2      UPDATE balance = 100 - 50
t3                                  UPDATE balance = 100 - 50    ← BUG: harusnya 0
```
User A dan B sama-sama withdraw 50 dari saldo 100. Tanpa lock, saldo akhir = 0 dengan 2 x 50 sukses, padahal seharusnya salah satu ditolak.

### Pessimistic locking (yang kita pakai):
```sql
SELECT * FROM accounts WHERE account_number = ? FOR UPDATE;
```
Baris di-lock sampai transaksi commit. User B nunggu (atau timeout).

### Optimistic locking (alternatif):
Kolom `version` (long). Saat update:
```sql
UPDATE accounts SET balance = ?, version = version + 1 WHERE id = ? AND version = ?
```
Kalau update return 0 row → someone updated first → throw `OptimisticLockException` → client retry.

Trade-off:
- **Pessimistic**: aman, tapi bisa deadlock; throughput turun kalau lock ditahan lama.
- **Optimistic**: throughput tinggi, tapi client harus siap retry.

### Deadlock

Terjadi kalau 2 transaksi lock resource dengan urutan berbeda:
- Txn1: lock A → coba lock B
- Txn2: lock B → coba lock A → deadlock

**Solusi standar**: **lock ordering**. Selalu lock account dengan nomor lebih kecil dulu. Kita implement di `TransferService.execute()`.

## 4. Idempotency

Definisi: memanggil operasi N kali menghasilkan efek yang sama dengan memanggil 1 kali.

Kenapa penting? Network mobile flaky. User tap tombol "Kirim" → request keluar → HP kehilangan sinyal sebelum response sampai. User tap lagi. Kalau backend tidak idempotent, transfer terjadi 2 kali.

**Solusi**: client generate `idempotencyKey` (UUID) → server simpan hasil pertama by key. Request kedua dengan key sama → return hasil pertama.

Endpoint yang wajib idempotent di bank: transfer, payment, register, order create.

## 5. OTP (One-Time Password)

Flow standar:
1. Server generate random 4/6 digit.
2. Simpan di Redis `SETEX otp:<userId>:<txnId> 300 <otp>` (TTL 5 menit).
3. Kirim via SMS gateway (Twilio, Vonage) atau WhatsApp.
4. User submit → server ambil dari Redis → verify → hapus.

**Best practice**:
- Rate limit (max 3 OTP / 5 menit / nomor) → cegah spam.
- Max 3 salah input → block.
- One-shot (hapus setelah dipakai).
- Jangan pernah log OTP.

## 6. Password Hashing

Never store plain password. Never use MD5/SHA1/SHA256 (fast → mudah brute force).

Gunakan **adaptive hash function** dengan salt:
- **BCrypt** (paling umum di Java Spring, default cost 10)
- **Argon2** (modern, lebih tahan GPU)
- **PBKDF2** (FIPS-compliant, sering di bank)

Spring: `new BCryptPasswordEncoder()` → hash + salt otomatis, tinggal `matches(plain, hash)`.

## 7. JWT (JSON Web Token)

Struktur: `<header>.<payload>.<signature>` (base64).

**Kelebihan**:
- Stateless — server tidak perlu simpan session.
- Bisa di-scale horizontal tanpa sticky session.

**Kekurangan**:
- Sulit revoke sebelum expiry.
- Payload publik (jangan simpan data sensitif).

**Best practice banking**:
- Access token pendek (5–15 menit).
- Refresh token panjang, simpan HttpOnly cookie.
- Sensitive action minta MFA (OTP) lagi.

## 8. CSRF vs XSS

- **CSRF**: attacker paksa browser user (yang login) submit request ke bank. Mitigasi: SameSite=strict cookie + CSRF token. Kalau stateless (JWT di header), CSRF nggak relevan (browser nggak auto-attach header).
- **XSS**: attacker inject JS ke halaman → bisa curi localStorage (termasuk JWT). Mitigasi: escape output, CSP, jangan pakai `dangerouslySetInnerHTML`, dan simpan token di HttpOnly cookie.

## 9. Rate Limiting

Untuk endpoint sensitif (login, OTP, transfer). Implementasi:
- **Bucket4j** di Java
- **API Gateway** (Kong, AWS API Gateway)
- **Redis-based** (INCR key WITH EX)

Contoh: max 5 login attempt / menit per IP + per email.

## 10. Audit Trail

Wajib bank (OJK, PCI-DSS):
- Siapa (user id + email)
- Apa (action)
- Kapan (timestamp UTC)
- Dimana (IP, user agent)
- Dampak (before → after)

Simpan **append-only** di tabel/koleksi terpisah. Retention biasanya 7 tahun.

## 11. Money Handling

- **Selalu** BigDecimal.
- Set `scale` (decimal places) & `RoundingMode` (biasanya `HALF_EVEN` alias banker's rounding).
- Simpan currency code (ISO 4217: IDR, USD, JPY).
- Untuk cross-currency: simpan rate + waktu quote.

```java
BigDecimal fee = amount
    .multiply(new BigDecimal("0.0025"))
    .setScale(2, RoundingMode.HALF_EVEN);
```

## 12. Reconciliation

Bank matching antara internal ledger dengan external system (partner bank, payment gateway).

Konsep:
- Nightly job compare txn log kita dengan settlement file dari partner.
- Mismatch → auto-flag untuk investigasi manual.

## 13. Regulasi umum yang harus tahu

- **OJK POJK 38/2016**: pengaturan penerapan manajemen risiko dalam penggunaan TI oleh Bank Umum.
- **Kominfo PP 71/2019**: penyelenggara sistem elektronik lingkup publik/privat.
- **PDP UU 27/2022**: perlindungan data pribadi. Wajib consent, right to be forgotten.
- **PCI-DSS**: standar internasional kartu kredit.

Kalau ditanya, cukup sebut nama & inti singkatnya — mereka tidak expect kamu hafal pasal.
