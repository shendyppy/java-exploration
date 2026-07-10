/**
 * Nabunk design tokens untuk React Native.
 * Diselaraskan dengan web (`frontend/web/src/app/globals.css`) — palet warm/oranye,
 * light theme. Satu sumber kebenaran: semua screen membaca dari sini.
 */

export const colors = {
  bg: "#f6f1ea",
  surface: "#ffffff",
  surfaceSoft: "#fbf5ec",
  surfaceSofter: "#fbf8f3",

  ink: "#291d11",
  inkDeep: "#3c2f1f",
  muted: "#a79880",
  muted2: "#5c4f3e",
  faint: "#b5a897",

  border: "#ede3d5",
  borderInput: "#e7dcce",
  line: "#f5eee3",

  primary: "#f97316",
  primaryHover: "#ea580c",
  primaryDark: "#c2410c",
  primarySoft: "#fef0e3",
  primarySoftBorder: "#f9cfa8",

  dark: "#291d11",
  danger: "#c0392b",
  dangerSoft: "#fdecea",
  dangerSoftBorder: "#f4c9c0",
  dangerInk: "#b23b2e",
  amber: "#e8a33d",
  coral: "#de3b2b",
  success: "#16a34a",
  successSoft: "#e9f6ec",

  // Teks sekunder lembut & track progress (dipakai luas di desain mobile).
  sub: "#8c7e70",
  track: "#f3eadc",
  pressed: "#fdfaf5",

  // Gradien hero (dipakai manual via expo-linear-gradient / fallback flat).
  heroFrom: "#fb923c",
  heroMid: "#f97316",
  heroTo: "#c2410c",

  // Kartu debit gelap (Home "Kartu Saya" & layar Kartu).
  cardDarkFrom: "#2a1b10",
  cardDarkTo: "#7c2d12",

  white: "#ffffff",
} as const;

/**
 * Palet aksen kategori (fg + bg lembut) — dipakai untuk ikon aksi cepat,
 * ikon transaksi, kategori insight, dsb. Selaras dengan prototype desain.
 */
export const accents = {
  orange: { fg: "#ea580c", bg: "#fef0e3" },
  amber: { fg: "#e8a33d", bg: "#fdf2e3" },
  green: { fg: "#16a34a", bg: "#e9f6ec" },
  blue: { fg: "#3b82f6", bg: "#eaf1fe" },
  violet: { fg: "#7c5cf6", bg: "#f0edfc" },
  teal: { fg: "#0fa8a0", bg: "#e6f5f3" },
  coral: { fg: "#de3b2b", bg: "#fdecea" },
  neutral: { fg: "#8c7e70", bg: "#f3eadc" },
} as const;

export type AccentName = keyof typeof accents;

export const radius = {
  xl: 22,
  lg: 16,
  md: 13,
  sm: 10,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const font = {
  // Plus Jakarta Sans dimuat via expo-font; fallback ke system.
  family: "PlusJakartaSans",
  familyBold: "PlusJakartaSans-Bold",
} as const;

/** Shadow lembut ala kartu Nabunk (cross-platform). */
export const cardShadow = {
  shadowColor: "#291d11",
  shadowOpacity: 0.08,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 10 },
  elevation: 3,
} as const;

export const buttonShadow = {
  shadowColor: colors.primary,
  shadowOpacity: 0.4,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 8 },
  elevation: 4,
} as const;
