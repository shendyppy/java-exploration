/* ---------- AppLoader ---------- */
import { brand } from "@/lib/brand";

/**
 * Full-screen branded loader — splash saat app-shell belum `ready`.
 * Menampilkan brand mark + nama + tagline, lalu animasi titik "Memuat…".
 *
 * Dipakai saat boot: selesai verifikasi sesi / hydrate data awal.
 * Untuk loading biasa di dalam page, pakai `Loader` (lebih ringan).
 */
export function AppLoader() {
  return (
    <div className="app-loader">
      <div className="app-loader-brand fade-up">
        <span className="brand-mark app-loader-mark">{brand.name[0].toLowerCase()}</span>
        <div style={{ textAlign: "left" }}>
          <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-.4px" }}>{brand.name}</div>
          <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{brand.tagline}</div>
        </div>
      </div>
      <div className="app-loader-dots" aria-label="Memuat" role="status">
        <span className="ld-dot" style={{ animationDelay: "0ms" }} />
        <span className="ld-dot" style={{ animationDelay: "160ms" }} />
        <span className="ld-dot" style={{ animationDelay: "320ms" }} />
        <span className="faint" style={{ marginLeft: 8 }}>
          Memuat…
        </span>
      </div>
    </div>
  );
}
