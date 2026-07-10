// Money helpers — SEMUA hitungan uang pakai integer minor-units (BigInt),
// TIDAK PERNAH pakai Number/float. Alasan: float (IEEE-754) tidak bisa
// merepresentasikan desimal dengan tepat, jadi 0.1 + 0.2 !== 0.3. Untuk uang
// itu fatal. Backend mengirim balance sebagai string BigDecimal (mis "5000000.0000"),
// jadi kita parse string itu langsung tanpa lewat Number.

type CurrencyMeta = { fraction: number; symbol: string };

// fraction = jumlah angka di belakang koma untuk currency tsb.
// IDR & JPY tidak punya sen → 0. USD/EUR/SGD → 2.
const CURRENCY_META: Record<string, CurrencyMeta> = {
  IDR: { fraction: 0, symbol: "Rp" },
  JPY: { fraction: 0, symbol: "¥" },
  USD: { fraction: 2, symbol: "$" },
  EUR: { fraction: 2, symbol: "€" },
  SGD: { fraction: 2, symbol: "S$" },
};

export function currencyMeta(currency: string): CurrencyMeta {
  return CURRENCY_META[currency] ?? { fraction: 2, symbol: currency + " " };
}

export function fractionDigits(currency: string): number {
  return currencyMeta(currency).fraction;
}

/**
 * Ubah string desimal (major units, mis "5000000.0000" atau "1.234,50" yang
 * sudah dibersihkan jadi "1234.50") menjadi minor units BigInt.
 * Contoh: toMinorUnits("1000.50", 2) => 100050n
 *
 * Menerima number juga (defensif) — kalau backend belum kirim uang sebagai
 * string, JSON number tetap diproses tanpa crash. Idealnya backend kirim string
 * supaya presisi tak lewat float sama sekali.
 */
export function toMinorUnits(value: string | number, fraction: number): bigint {
  if (value === null || value === undefined || value === "") return 0n;
  const trimmed = String(value).trim();
  const negative = trimmed.startsWith("-");
  // Sisakan digit dan titik saja (pemisah ribuan/simbol dibuang di layer input).
  const cleaned = trimmed.replace(/[^0-9.]/g, "");
  const [intRaw, fracRaw = ""] = cleaned.split(".");
  const intPart = intRaw || "0";
  const fracPart = (fracRaw + "0".repeat(fraction)).slice(0, fraction);
  const combined = intPart + fracPart;
  const magnitude = BigInt(combined || "0");
  return negative ? -magnitude : magnitude;
}

/** Kebalikan toMinorUnits — untuk dikirim ke backend sebagai string desimal. */
export function minorToDecimalString(minor: bigint, fraction: number): string {
  const negative = minor < 0n;
  const digits = (negative ? -minor : minor).toString();
  if (fraction === 0) return (negative ? "-" : "") + digits;
  const padded = digits.padStart(fraction + 1, "0");
  const intPart = padded.slice(0, padded.length - fraction);
  const fracPart = padded.slice(padded.length - fraction);
  return (negative ? "-" : "") + intPart + "." + fracPart;
}

// Sisipkan pemisah ribuan gaya id-ID (titik).
function groupThousands(intDigits: string): string {
  return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Format minor-units jadi angka manusiawi tanpa simbol, mis 100050n(2) => "1.000,50". */
export function formatMinor(minor: bigint, fraction: number): string {
  const negative = minor < 0n;
  const digits = (negative ? -minor : minor).toString();
  const sign = negative ? "-" : "";
  if (fraction === 0) return sign + groupThousands(digits);
  const padded = digits.padStart(fraction + 1, "0");
  const intPart = padded.slice(0, padded.length - fraction);
  const fracPart = padded.slice(padded.length - fraction);
  return sign + groupThousands(intPart) + "," + fracPart;
}

/**
 * Format nilai uang (string desimal dari backend, atau minor-units) + simbol currency.
 * Ini pengganti `Number(x).toLocaleString(...)` yang rawan hilang presisi.
 */
export function formatMoney(value: string | number, currency: string): string {
  const { fraction, symbol } = currencyMeta(currency);
  const minor = toMinorUnits(String(value), fraction);
  return `${symbol} ${formatMinor(minor, fraction)}`;
}

/** Format langsung dari minor-units + currency (dipakai untuk hasil hitungan). */
export function formatMoneyMinor(minor: bigint, currency: string): string {
  const { fraction, symbol } = currencyMeta(currency);
  return `${symbol} ${formatMinor(minor, fraction)}`;
}
