# Nabunk Mobile

Aplikasi mobile **Nabunk Digital Banking** — Expo (SDK 54) + React Native + expo-router.
Terhubung ke backend Spring yang sama di repo ini (`../../backend`).

## Menjalankan

```bash
cd frontend/mobile
npm install --legacy-peer-deps   # React 19 + Expo 57: peer deps butuh flag ini
npm start                        # buka Expo Dev Tools, scan QR dengan Expo Go
```

Backend harus jalan lebih dulu (profil `local`, port 8080):

```bash
cd ../../backend
./mvnw spring-boot:run    # atau mvnw.cmd di Windows
```

Akun demo: `alice@nabunk.test` / `password123` (sudah di-prefill di layar Masuk).

## Menghubungkan ke backend (PENTING untuk HP fisik)

Base URL API dibaca dari `app.json` → `expo.extra.apiBaseUrl` (default
`http://localhost:8080`), atau di-override via env `EXPO_PUBLIC_API_BASE_URL`.

- **Emulator Android**: `http://10.0.2.2:8080`
- **Simulator iOS / Expo web**: `http://localhost:8080` (default sudah ok)
- **HP fisik (Expo Go)**: `localhost` menunjuk ke HP, bukan ke mesin backend.
  Pakai IP LAN mesin backend, mis:

  ```bash
  EXPO_PUBLIC_API_BASE_URL=http://192.168.1.10:8080 npm start
  ```

  (cari IP dengan `ipconfig` di Windows). Pastikan HP & mesin di Wi-Fi yang sama,
  dan Spring meng-allow origin/host tsb.

## Struktur

```
app/                 # rute file-based (expo-router)
  _layout.tsx        # root: SessionProvider + auth-gate + Stack
  login / register   # layar auth
  (tabs)/            # bottom tabs: Beranda, Pocket, Kartu, Profil
  transfer, transactions, deposito, qris, tagihan, split, insights  # push screens
lib/                 # theme, money (BigInt), api, session (SecureStore), types, dll
components/          # ui primitives, brand (logo/hero), sheet, nav
assets/              # icon & splash Nabunk (di-generate dari logo 'n')
```

## QRIS (scan nyata)

Fitur QRIS beneran: `expo-camera` memindai QR → `POST /api/qris/inquiry` (resolve
merchant) → `POST /api/qris/pay` (debit pembayar + credit merchant, double-entry,
tanpa OTP). Format QR internal Nabunk: `nabunk://pay?m=<rekening>&a=<nominal opsional>`.

Cara coba:
1. Buka `docs/qris-demo/index.html` di layar laptop/monitor (ada 3 QR merchant demo).
2. Di app: tab **QRIS → Bayar**, arahkan kamera ke QR → konfirmasi → bayar.
3. Saldo Alice berkurang, transaksi & notifikasi tercatat.

Mode **Terima** menampilkan QR rekeningmu sendiri (`react-native-qrcode-svg`) —
device lain bisa scan untuk membayarmu (transfer via QR, nyata).

> Kamera hanya jalan di device/emulator (bukan Expo web). Butuh dev build atau
> Expo Go SDK 54 di HP.

## Notifikasi real-time (SSE)

`react-native-sse` membuka `GET /api/notifications/stream` dengan header Bearer.
Event `notification` masuk live → badge di lonceng dashboard + layar Notifikasi
ter-update tanpa refresh. Saat reconnect, daftar di-fetch ulang (reconcile).

## Catatan desain

- Design system (warna oranye `#f97316`, bg warm `#f6f1ea`) diselaraskan dengan
  web (`frontend/web/src/app/globals.css`) — sumber yang sama dengan desain
  "Nabunk.dc.html".
- Font memakai system font (Plus Jakarta Sans belum di-bundle; bisa ditambah
  lewat `@expo-google-fonts/plus-jakarta-sans` bila diinginkan).
- Uang selalu dihitung sebagai minor-units `BigInt` (lihat `lib/money.ts`),
  tidak pernah lewat `Number`/float — konsisten dengan konvensi backend.
