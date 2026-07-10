/**
 * Brand terpusat. Semua titik user-facing (judul tab, sidebar, hero auth, modal
 * kontak, copy notifikasi) membaca dari sini — jadi rebrand cukup ubah di satu
 * tempat. Nama internal (package Java `com.smbc.banking`) sengaja tidak diubah.
 */
export const brand = {
  /** Nama produk yang tampil ke user. */
  name: "nabunk",
  /** Tagline / sub-label di samping nama (mis. "Nabunk Digital Banking"). */
  tagline: "Digital Banking",
  /** Email support yang tampil di modal "Hubungi kami". */
  supportEmail: "halo@nabunk.id",
  /** Domain email akun demo (mis. alice@<domain>). */
  demoDomain: "nabunk.test",
} as const;

/** Bangun email demo dari local-part, mis. demoEmail("alice") → "alice@nabunk.test". */
export function demoEmail(local: string): string {
  return `${local}@${brand.demoDomain}`;
}
