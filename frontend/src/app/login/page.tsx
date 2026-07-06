"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { saveSession, SessionUser } from "@/lib/auth";
import { Alert, Icon, PasswordInput, Spinner } from "@/components/ui";

type AuthResponse = { accessToken: string; user: SessionUser };

const STATS = [
  { n: "12 jt+", l: "Nasabah aktif" },
  { n: "99,9%", l: "Uptime layanan" },
  { n: "<3 dtk", l: "Transfer real-time" },
];

const DEMO = [
  { label: "Alice", email: "alice@smbc.test" },
  { label: "Bob", email: "bob@smbc.test" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("alice@smbc.test");
  const [password, setPassword] = useState("password123");
  const [remember, setRemember] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const data = await api<AuthResponse>("POST", "/api/auth/login", { email, password });
      saveSession(data.accessToken, data.user);
      router.push("/dashboard");
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-split">
      {/* LEFT — hero */}
      <div className="auth-hero">
        <div className="hero-blob" style={{ right: -140, top: -120, width: 420, height: 420, background: "rgba(255,255,255,.06)" }} />
        <div className="hero-blob" style={{ right: 40, bottom: -160, width: 340, height: 340, background: "rgba(255,255,255,.05)" }} />
        <div className="brand" style={{ position: "relative", zIndex: 2, color: "#fff" }}>
          <span style={{ width: 40, height: 40, borderRadius: 11, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", color: "#0a7c3e", fontWeight: 800, fontSize: 20 }}>S</span>
          <span style={{ fontSize: 19 }}>SMBC <span style={{ fontWeight: 500, opacity: .85 }}>Digital</span></span>
        </div>
        <div style={{ marginTop: "auto", position: "relative", zIndex: 2, maxWidth: 520 }}>
          <div className="hero-pill" style={{ marginBottom: 22 }}>
            <Icon name="verified_user" size={16} /> Terlindungi enkripsi tingkat bank
          </div>
          <h1 style={{ fontSize: 46, lineHeight: 1.05, fontWeight: 800, letterSpacing: "-1.4px", margin: "0 0 18px" }}>
            Perbankan digital,<br />secepat pikiran Anda.
          </h1>
          <p style={{ fontSize: 16, lineHeight: 1.6, color: "rgba(255,255,255,.82)", margin: "0 0 34px" }}>
            Kelola rekening, transfer instan, dan pantau setiap transaksi — semua dalam satu tempat yang aman.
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

      {/* RIGHT — login */}
      <div className="auth-panel">
        <div className="auth-card">
          <div className="eyebrow" style={{ marginBottom: 10 }}>Selamat datang</div>
          <h2 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-.8px", margin: "0 0 8px" }}>Masuk ke akun Anda</h2>
          <p style={{ fontSize: 14.5, color: "var(--muted-2)", margin: "0 0 26px" }}>Gunakan email dan password Anda.</p>

          <form onSubmit={onSubmit}>
            <label className="label" style={{ display: "block", marginBottom: 8 }}>Email</label>
            <div className="input-icon" style={{ marginBottom: 18 }}>
              <Icon name="person" className="lead" />
              <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="nama@email.com" autoComplete="email" />
            </div>

            <label className="label" style={{ display: "block", marginBottom: 8 }}>Password</label>
            <div style={{ marginBottom: 16 }}>
              <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Masukkan password" autoComplete="current-password" />
            </div>

            <div className="between" style={{ marginBottom: 22 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: "#3a4a42", cursor: "pointer" }} onClick={(e) => { e.preventDefault(); setRemember((r) => !r); }}>
                <span style={{ width: 20, height: 20, borderRadius: 6, border: `1.5px solid ${remember ? "var(--primary)" : "var(--border-input)"}`, background: remember ? "var(--primary)" : "#fff", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
                  {remember && <Icon name="check" size={15} />}
                </span>
                Ingat perangkat ini
              </label>
            </div>

            {err && <div style={{ marginBottom: 16 }}><Alert>{err}</Alert></div>}

            <button className="btn btn-block btn-lift" disabled={loading} style={{ height: 52, fontSize: 16 }}>
              {loading ? <><Spinner /> Memproses…</> : <>Masuk <Icon name="arrow_forward" /></>}
            </button>
          </form>

          <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "22px 0" }}>
            <div style={{ flex: 1, height: 1, background: "#e1e8e4" }} />
            <span style={{ fontSize: 12, color: "var(--muted)" }}>akun demo</span>
            <div style={{ flex: 1, height: 1, background: "#e1e8e4" }} />
          </div>
          <div className="cluster" style={{ justifyContent: "center", gap: 8 }}>
            {DEMO.map((d) => (
              <button key={d.email} type="button" className="btn btn-outline btn-sm" onClick={() => { setEmail(d.email); setPassword("password123"); }}>
                {d.label}
              </button>
            ))}
          </div>

          <p style={{ textAlign: "center", fontSize: 13.5, color: "var(--muted-2)", margin: "26px 0 0" }}>
            Belum punya akun? <Link href="/register" style={{ color: "var(--primary)", fontWeight: 700 }}>Buka rekening</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
