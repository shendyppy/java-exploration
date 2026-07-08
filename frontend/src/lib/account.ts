/* Label akun/rekening/pocket yang dipakai dashboard, transfer, dan mutasi.
   Pocket (category "POCKET") ditandai dengan nama; rekening utama memakai label
   tipe (Tabungan/Giro/Deposito). Dipusatkan di sini supaya konsisten lintas
   halaman — sebelumnya TYPE_LABEL diduplikasi per-page dengan key "DEPOSIT"
   yang tidak cocok dgn enum BE "TIME_DEPOSIT" (latent bug); versi ini memakai
   key yang benar. */
export type AccountCategory = "MAIN" | "POCKET";

export const TYPE_LABEL: Record<string, string> = {
  SAVINGS: "Tabungan",
  CHECKING: "Giro",
  TIME_DEPOSIT: "Deposito",
};

/** Bentuk akun minimal yang dibutuhkan helper label. */
type AccountLike = {
  accountType?: string;
  category?: AccountCategory | string | null;
  name?: string | null;
};

/** Label utama: nama pocket untuk POCKET, label tipe untuk MAIN. */
export function accountLabel(a: AccountLike): string {
  const cat = (a.category ?? "MAIN") as AccountCategory;
  if (cat === "POCKET") return a.name?.trim() || "Pocket";
  return TYPE_LABEL[a.accountType ?? ""] ?? a.accountType ?? "Rekening";
}

/** Tag singkat pembeda jenis akun. */
export function accountKind(a: AccountLike): "Utama" | "Pocket" {
  return ((a.category ?? "MAIN") as AccountCategory) === "POCKET" ? "Pocket" : "Utama";
}
