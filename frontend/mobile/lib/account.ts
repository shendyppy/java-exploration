// Label akun/pocket (port dari web `lib/account.ts`).
export type AccountCategory = "MAIN" | "POCKET";

export const TYPE_LABEL: Record<string, string> = {
  SAVINGS: "Tabungan",
  CHECKING: "Giro",
  TIME_DEPOSIT: "Deposito",
};

type AccountLike = {
  accountType?: string;
  category?: AccountCategory | string | null;
  name?: string | null;
};

export function accountLabel(a: AccountLike): string {
  const cat = (a.category ?? "MAIN") as AccountCategory;
  if (cat === "POCKET") return a.name?.trim() || "Pocket";
  return TYPE_LABEL[a.accountType ?? ""] ?? a.accountType ?? "Rekening";
}

export function accountKind(a: AccountLike): "Utama" | "Pocket" {
  return ((a.category ?? "MAIN") as AccountCategory) === "POCKET" ? "Pocket" : "Utama";
}

/** Masking nomor rekening jadi grup 4 digit dengan sebagian disembunyikan. */
export function maskAccount(no: string): string {
  if (!no) return "";
  if (no.length <= 4) return no;
  const last = no.slice(-4);
  return `•••• ${last}`;
}
