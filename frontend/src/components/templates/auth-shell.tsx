"use client";
import { Icon } from "@/components/atoms";
import { brand } from "@/lib/brand";

const STATS = [
  { n: "12 jt+", l: "Nasabah aktif" },
  { n: "99,9%", l: "Uptime layanan" },
  { n: "<3 dtk", l: "Transfer real-time" },
];

/* Layout auth persisten: hero kiri (brand + headline + stats) yang
   mode-independen — tidak ikut re-mount saat toggle login↔register, jadi
   penjelasan kiri tetap di layar & hanya panel kanan yang berganti.
   Dipakai AuthScreen. */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-split">
      <div className="auth-hero">
        <div className="hero-blob" style={{ right: -140, top: -120, width: 420, height: 420, background: "rgba(255,255,255,.06)" }} />
        <div className="hero-blob" style={{ right: 40, bottom: -160, width: 340, height: 340, background: "rgba(255,255,255,.05)" }} />
        <div className="brand" style={{ position: "relative", zIndex: 2, color: "#fff" }}>
          <span style={{ width: 40, height: 40, borderRadius: 11, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", color: "#0a7c3e", fontWeight: 800, fontSize: 20 }}>{brand.name[0]}</span>
          <span style={{ fontSize: 19 }}>{brand.name} <span style={{ fontWeight: 500, opacity: .85 }}>{brand.tagline}</span></span>
        </div>
        <div style={{ marginTop: "auto", position: "relative", zIndex: 2, maxWidth: 520 }}>
          <div className="hero-pill" style={{ marginBottom: 22 }}>
            <Icon name="verified_user" size={16} /> Terlindungi enkripsi tingkat bank
          </div>
          <h1 style={{ fontSize: 46, lineHeight: 1.05, fontWeight: 800, letterSpacing: "-1.4px", margin: "0 0 18px" }}>
            Perbankan digital,<br />secepat pikiran Anda.
          </h1>
          <p style={{ fontSize: 16, lineHeight: 1.6, color: "rgba(255,255,255,.82)", margin: "0 0 34px" }}>
            Kelola rekening &amp; pocket, transfer instan, dan pantau setiap transaksi — semua dalam satu tempat yang aman.
          </p>
          <div style={{ display: "flex", gap: 26, flexWrap: "wrap" }}>
            {STATS.map((s, i) => (
              <div key={s.l} style={{ display: "flex", gap: 26 }}>
                {i > 0 && <div style={{ width: 1, background: "rgba(255,255,255,.2)" }} />}
                <div>
                  <div className="hero-stat-num">{s.n}</div>
                  <div style={{ fontSize: 13, color: "rgba(255,255,255,.7)" }}>{s.l}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Panel kanan — slot utk form aktif (login/register). */}
      <div className="auth-panel">{children}</div>
    </div>
  );
}
