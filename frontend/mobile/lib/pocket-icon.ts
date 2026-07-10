// Pemetaan nama pocket → ikon Ionicons (versi ringkas dari web pocket-icon.ts).
// Cocokkan substring lowercase ke aturan pertama yang kena; fallback "wallet".
import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";

type IoniconName = ComponentProps<typeof Ionicons>["name"];
type Rule = { kw: string[]; icon: IoniconName };

const RULES: Rule[] = [
  { kw: ["liburan", "vacation", "holiday", "wisata", "pantai", "trip", "travel", "jalan"], icon: "airplane" },
  { kw: ["tiket", "konser", "concert", "event", "festival", "bioskop", "movie"], icon: "ticket" },
  { kw: ["darurat", "emergency", "aman", "siaga"], icon: "shield-checkmark" },
  { kw: ["rumah", "house", "home", "tanah", "kavling"], icon: "home" },
  { kw: ["renovasi", "bangun", "perbaikan", "construction"], icon: "construct" },
  { kw: ["mobil", "car", "kendaraan"], icon: "car-sport" },
  { kw: ["motor", "vespa", "nmax", "vario"], icon: "bicycle" },
  { kw: ["sepeda", "bike"], icon: "bicycle" },
  { kw: ["pendidikan", "sekolah", "kuliah", "kampus", "kursus", "buku", "book"], icon: "school" },
  { kw: ["kesehatan", "health", "medis", "dokter", "obat", "klinik"], icon: "medkit" },
  { kw: ["monitor", "laptop", "komputer", "pc", "gadget", "hp", "phone", "iphone"], icon: "hardware-chip" },
  { kw: ["kamera", "camera", "dslr", "gopro"], icon: "camera" },
  { kw: ["headphone", "headset", "audio", "speaker", "airpods"], icon: "headset" },
  { kw: ["game", "gaming", "ps5", "playstation", "nintendo", "xbox"], icon: "game-controller" },
  { kw: ["belanja", "shopping", "baju", "sepatu", "sneaker", "fashion", "tas"], icon: "bag-handle" },
  { kw: ["makan", "food", "kuliner", "resto", "kafe", "kopi", "coffee"], icon: "restaurant" },
  { kw: ["olahraga", "sport", "gym", "fitness", "lari", "futsal", "bola"], icon: "barbell" },
  { kw: ["musik", "music", "gitar", "piano", "drum"], icon: "musical-notes" },
  { kw: ["nikah", "wedding", "pernikahan", "lamaran"], icon: "diamond" },
  { kw: ["bayi", "anak", "baby", "kids"], icon: "happy" },
  { kw: ["hadiah", "gift", "ultah", "birthday", "kado", "lebaran", "natal"], icon: "gift" },
  { kw: ["hewan", "pet", "kucing", "anjing"], icon: "paw" },
  { kw: ["ibadah", "haji", "umroh", "qurban", "zakat", "donasi", "sedekah"], icon: "heart" },
  { kw: ["listrik", "pln", "token", "air", "pdam", "internet", "wifi", "pulsa"], icon: "flash" },
  { kw: ["investasi", "saham", "reksadana", "crypto", "emas", "gold"], icon: "trending-up" },
  { kw: ["bisnis", "usaha", "modal", "warung", "startup"], icon: "briefcase" },
  { kw: ["pohon", "tanaman", "kebun", "garden", "eco"], icon: "leaf" },
];

export function pickPocketIcon(name?: string | null): IoniconName {
  if (!name) return "wallet";
  const s = ` ${name.toLowerCase()} `;
  for (const r of RULES) if (r.kw.some((k) => s.includes(k))) return r.icon;
  return "wallet";
}

/**
 * Pilihan ikon untuk picker "Buat Pocket" — kurasi ikon populer yang mencakup
 * tujuan tabungan umum. Nilai disimpan sebagai `iconKey` di backend.
 */
export const POCKET_ICON_CHOICES: IoniconName[] = [
  "wallet",
  "airplane",
  "hardware-chip",
  "home",
  "heart",
  "car-sport",
  "school",
  "restaurant",
  "diamond",
  "shield-checkmark",
  "gift",
  "barbell",
];

/** Ikon efektif pocket: pakai pilihan user (`iconKey`) bila valid, else derivasi dari nama. */
export function resolvePocketIcon(account: { iconKey?: string | null; name?: string | null }): IoniconName {
  const key = account.iconKey?.trim();
  if (key) return key as IoniconName;
  return pickPocketIcon(account.name);
}
