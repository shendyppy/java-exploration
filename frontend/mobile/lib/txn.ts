// Visual transaksi: dari (type/description/category) → ikon Ionicons + aksen warna.
// Satu sumber kebenaran dipakai Beranda, Riwayat, dan sheet detail transaksi,
// supaya ikon/warna tiap transaksi konsisten seperti di desain.
import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import { accents, AccentName } from "./theme";
import { Txn } from "./types";

type IoniconName = ComponentProps<typeof Ionicons>["name"];
export type TxnVisual = { icon: IoniconName; fg: string; bg: string };

type TxnLike = Pick<Txn, "type"> &
  Partial<Pick<Txn, "description" | "category" | "categoryLabel">>;

/** Transaksi dana masuk (kredit)? Diturunkan dari `type`. */
export function isCreditTxn(t: Pick<Txn, "type">): boolean {
  return /TOPUP|CREDIT|RECEIVE|DEPOSIT|INTEREST|REFUND|IN$/i.test(t.type);
}

function tint(icon: IoniconName, a: AccentName): TxnVisual {
  return { icon, fg: accents[a].fg, bg: accents[a].bg };
}

/** Padanan visual per transaksi (ikon + aksen), mirip prototype mobile. */
export function txnVisual(t: TxnLike): TxnVisual {
  const s = `${t.type} ${t.description ?? ""} ${t.category ?? ""} ${t.categoryLabel ?? ""}`.toLowerCase();
  if (/qris|qr[_\s-]?code/.test(s)) return tint("qr-code", "violet");
  if (/gaji|salary|payroll/.test(s)) return tint("cash", "green");
  if (/bunga|interest|deposito|deposit/.test(s)) return tint("trending-up", "green");
  if (/listrik|pln|token|bpjs|tagihan|\bbill|internet|indihome|pdam|\bair\b|pulsa|pasca/.test(s))
    return tint("flash", "amber");
  if (/split|patungan|group/.test(s)) return tint("people", "blue");
  if (/pocket|auto.?save|nabung|tabungan|savings/.test(s)) return tint("wallet", "orange");
  if (/topup|top.?up|gopay|ovo|dana|e-?wallet|wallet/.test(s)) return tint("wallet", "teal");
  if (/netflix|spotify|langganan|subscription|film|movie|hiburan/.test(s)) return tint("film", "coral");
  if (/transfer|kirim|send/.test(s)) return tint("swap-horizontal", isCreditTxn(t) ? "green" : "coral");
  return isCreditTxn(t) ? tint("arrow-down", "green") : tint("arrow-up", "orange");
}
