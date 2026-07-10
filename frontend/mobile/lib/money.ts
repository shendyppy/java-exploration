// Money helpers — SEMUA hitungan uang pakai integer minor-units (BigInt),
// TIDAK PERNAH pakai Number/float. Backend mengirim balance sebagai string
// BigDecimal (mis "5000000.0000"), jadi kita parse string itu langsung tanpa
// lewat Number. (Port verbatim dari web `lib/money.ts`.)

type CurrencyMeta = { fraction: number; symbol: string };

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

export function toMinorUnits(value: string | number, fraction: number): bigint {
  if (value === null || value === undefined || value === "") return 0n;
  const trimmed = String(value).trim();
  const negative = trimmed.startsWith("-");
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

function groupThousands(intDigits: string): string {
  return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Grouping ribuan untuk **input nominal live** (id-ID, separator `.`).
 * Menerima digits mentah (mis. "5000000") → "5.000.000". Non-digit dibuang.
 * Dipakai MoneyInput agar nominal tampil Rp 5.000.000, bukan 5000000 polos.
 */
export function groupIDR(digits: string): string {
  const d = (digits ?? "").replace(/\D/g, "");
  return d ? groupThousands(d) : "";
}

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

export function formatMoney(value: string | number, currency: string): string {
  const { fraction, symbol } = currencyMeta(currency);
  const minor = toMinorUnits(String(value), fraction);
  return `${symbol} ${formatMinor(minor, fraction)}`;
}

export function formatMoneyMinor(minor: bigint, currency: string): string {
  const { fraction, symbol } = currencyMeta(currency);
  return `${symbol} ${formatMinor(minor, fraction)}`;
}

/**
 * Bersihkan input nominal dari user sesuai fraction currency (port dari
 * transfer page). fraction 0 → buang semua titik; fraction>0 → satu titik,
 * digit desimal dipangkas ke `fraction`.
 */
export function sanitizeAmountInput(v: string, fraction: number): string {
  let c = v.replace(/[^0-9.,]/g, "").replace(/,/g, ".");
  if (fraction === 0) {
    c = c.replace(/\./g, "");
  } else {
    const d = c.indexOf(".");
    if (d !== -1) {
      c = c.slice(0, d + 1) + c.slice(d + 1).replace(/\./g, "").slice(0, fraction);
    }
  }
  return c;
}

/** Ringkas untuk grafik/summary: "Rp 3,2 jt". */
export function compactIDR(v: string | number): string {
  const n = typeof v === "number" ? v : Number(v);
  if (n >= 1e9) return `Rp ${(n / 1e9).toFixed(1).replace(".", ",")} M`;
  if (n >= 1e6) return `Rp ${(n / 1e6).toFixed(1).replace(".", ",")} jt`;
  if (n >= 1e3) return `Rp ${Math.round(n / 1e3)} rb`;
  return `Rp ${Math.round(n)}`;
}
