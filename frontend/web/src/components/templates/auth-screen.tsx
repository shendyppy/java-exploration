"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { saveSession, SessionUser } from "@/lib/auth";
import { brand, demoEmail } from "@/lib/brand";
import { AuthShell } from "./auth-shell";
import { Icon, Spinner } from "@/components/atoms";
import { Alert, Field, PasswordInput } from "@/components/molecules";

type Mode = "login" | "register";
type AuthResponse = { accessToken: string; user: SessionUser };

/* Satu layar auth: hero kiri persisten (AuthShell), panel kanan berganti antara
   form login & register secara in-place (setMode, tanpa navigasi route) sehingga
   hero tidak flash. `key={mode}` pada .auth-card memaksa re-mount → animasi
   fadeUp-nya terulik → transisi "dinamis" saat ganti mode. */
export function AuthScreen({ initialMode = "login" }: { initialMode?: Mode }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);

  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // --- login fields ---
  const [email, setEmail] = useState(demoEmail("alice"));
  const [password, setPassword] = useState("password123");
  const [remember, setRemember] = useState(true);

  // --- register fields ---
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phoneNumber: "+628",
    password: "",
    identityNumber: "",
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });
  const blur = (k: string) => () => setTouched((t) => ({ ...t, [k]: true }));

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (form.fullName.trim().length < 3) e.fullName = "Nama minimal 3 karakter";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Format email tidak valid";
    if (!/^\+?[0-9]{10,15}$/.test(form.phoneNumber))
      e.phoneNumber = "Nomor 10–15 digit, boleh diawali +";
    if (form.password.length < 8) e.password = "Password minimal 8 karakter";
    if (form.identityNumber && !/^[0-9]{16}$/.test(form.identityNumber))
      e.identityNumber = "NIK harus 16 digit";
    return e;
  }, [form]);
  const regValid = Object.keys(errors).length === 0;

  function switchMode(next: Mode) {
    if (next === mode) return;
    setErr(null);
    setMode(next);
  }

  async function submitLogin(e: React.FormEvent) {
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

  async function submitRegister(e: React.FormEvent) {
    e.preventDefault();
    setTouched({
      fullName: true,
      email: true,
      phoneNumber: true,
      password: true,
      identityNumber: true,
    });
    if (!regValid) return;
    setErr(null);
    setLoading(true);
    try {
      const payload = { ...form, identityNumber: form.identityNumber || undefined };
      const data = await api<AuthResponse>("POST", "/api/auth/register", payload);
      saveSession(data.accessToken, data.user);
      router.push("/dashboard");
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  const DEMO = [
    { label: "Alice", email: demoEmail("alice") },
    { label: "Bob", email: demoEmail("bob") },
  ];

  return (
    <AuthShell>
      <div className="auth-card" key={mode}>
        {mode === "login" ? (
          <>
            <div className="eyebrow" style={{ marginBottom: 10 }}>
              Selamat datang
            </div>
            <h2
              style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-.8px", margin: "0 0 8px" }}
            >
              Masuk ke akun Anda
            </h2>
            <p style={{ fontSize: 14.5, color: "var(--muted-2)", margin: "0 0 26px" }}>
              Gunakan email dan password Anda.
            </p>

            <form onSubmit={submitLogin}>
              <label className="label" style={{ display: "block", marginBottom: 8 }}>
                Email
              </label>
              <div className="input-icon" style={{ marginBottom: 18 }}>
                <Icon name="person" className="lead" />
                <input
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  placeholder="nama@email.com"
                  autoComplete="email"
                />
              </div>

              <label className="label" style={{ display: "block", marginBottom: 8 }}>
                Password
              </label>
              <div style={{ marginBottom: 16 }}>
                <PasswordInput
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                />
              </div>

              <div className="between" style={{ marginBottom: 22 }}>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 13.5,
                    color: "var(--muted-2)",
                    cursor: "pointer",
                  }}
                  onClick={(e) => {
                    e.preventDefault();
                    setRemember((r) => !r);
                  }}
                >
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 6,
                      border: `1.5px solid ${remember ? "var(--primary)" : "var(--border-input)"}`,
                      background: remember ? "var(--primary)" : "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#fff",
                    }}
                  >
                    {remember && <Icon name="check" size={15} />}
                  </span>
                  Ingat perangkat ini
                </label>
              </div>

              {err && (
                <div style={{ marginBottom: 16 }}>
                  <Alert>{err}</Alert>
                </div>
              )}

              <button
                className="btn btn-block btn-lift"
                disabled={loading}
                style={{ height: 52, fontSize: 16 }}
              >
                {loading ? (
                  <>
                    <Spinner /> Memproses…
                  </>
                ) : (
                  <>
                    Masuk <Icon name="arrow_forward" />
                  </>
                )}
              </button>
            </form>

            <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "22px 0" }}>
              <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
              <span style={{ fontSize: 12, color: "var(--muted)" }}>akun demo</span>
              <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
            </div>
            <div className="cluster" style={{ justifyContent: "center", gap: 8 }}>
              {DEMO.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setEmail(d.email);
                    setPassword("password123");
                  }}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <p
              style={{
                textAlign: "center",
                fontSize: 13.5,
                color: "var(--muted-2)",
                margin: "26px 0 0",
              }}
            >
              Belum punya akun?{" "}
              <button type="button" className="link-btn" onClick={() => switchMode("register")}>
                Buka rekening
              </button>
            </p>
          </>
        ) : (
          <>
            <div className="eyebrow" style={{ marginBottom: 10 }}>
              Buka rekening
            </div>
            <h2
              style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-.6px", margin: "0 0 6px" }}
            >
              Buat akun baru
            </h2>
            <p style={{ fontSize: 14, color: "var(--muted-2)", margin: "0 0 22px" }}>
              Lengkapi data untuk mulai bertransaksi.
            </p>

            <form onSubmit={submitRegister} className="stack">
              <Field label="Nama lengkap" error={touched.fullName ? errors.fullName : undefined}>
                <input
                  className={`input ${touched.fullName && errors.fullName ? "input-invalid" : ""}`}
                  value={form.fullName}
                  onChange={set("fullName")}
                  onBlur={blur("fullName")}
                />
              </Field>
              <Field label="Email" error={touched.email ? errors.email : undefined}>
                <input
                  className={`input ${touched.email && errors.email ? "input-invalid" : ""}`}
                  type="email"
                  value={form.email}
                  onChange={set("email")}
                  onBlur={blur("email")}
                />
              </Field>
              <Field label="Nomor HP" error={touched.phoneNumber ? errors.phoneNumber : undefined}>
                <input
                  className={`input ${touched.phoneNumber && errors.phoneNumber ? "input-invalid" : ""}`}
                  inputMode="tel"
                  value={form.phoneNumber}
                  onChange={set("phoneNumber")}
                  onBlur={blur("phoneNumber")}
                />
              </Field>
              <Field
                label="NIK (opsional)"
                error={touched.identityNumber ? errors.identityNumber : undefined}
                hint="16 digit KTP"
              >
                <input
                  className={`input ${touched.identityNumber && errors.identityNumber ? "input-invalid" : ""}`}
                  inputMode="numeric"
                  maxLength={16}
                  value={form.identityNumber}
                  onChange={(e) =>
                    setForm({ ...form, identityNumber: e.target.value.replace(/\D/g, "") })
                  }
                  onBlur={blur("identityNumber")}
                />
              </Field>
              <Field
                label="Password"
                error={touched.password ? errors.password : undefined}
                hint="Minimal 8 karakter"
              >
                <PasswordInput
                  value={form.password}
                  onChange={set("password")}
                  onBlur={blur("password")}
                  autoComplete="new-password"
                />
              </Field>

              {err && <Alert>{err}</Alert>}

              <button className="btn btn-block btn-lift" disabled={loading}>
                {loading ? (
                  <>
                    <Spinner /> Memproses…
                  </>
                ) : (
                  <>
                    Buka rekening <Icon name="arrow_forward" />
                  </>
                )}
              </button>
            </form>

            <p
              style={{
                textAlign: "center",
                fontSize: 13.5,
                color: "var(--muted-2)",
                marginTop: 20,
              }}
            >
              Sudah punya akun?{" "}
              <button type="button" className="link-btn" onClick={() => switchMode("login")}>
                Masuk
              </button>
            </p>
          </>
        )}
      </div>
    </AuthShell>
  );
}
