"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { saveSession, SessionUser } from "@/lib/auth";
import { Alert, Field, Icon, PasswordInput, Spinner } from "@/components/ui";

type AuthResponse = { accessToken: string; user: SessionUser };

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ fullName: "", email: "", phoneNumber: "+628", password: "", identityNumber: "" });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  const blur = (k: string) => () => setTouched((t) => ({ ...t, [k]: true }));

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (form.fullName.trim().length < 3) e.fullName = "Nama minimal 3 karakter";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Format email tidak valid";
    if (!/^\+?[0-9]{10,15}$/.test(form.phoneNumber)) e.phoneNumber = "Nomor 10–15 digit, boleh diawali +";
    if (form.password.length < 8) e.password = "Password minimal 8 karakter";
    if (form.identityNumber && !/^[0-9]{16}$/.test(form.identityNumber)) e.identityNumber = "NIK harus 16 digit";
    return e;
  }, [form]);
  const valid = Object.keys(errors).length === 0;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched({ fullName: true, email: true, phoneNumber: true, password: true, identityNumber: true });
    if (!valid) return;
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

  return (
    <div style={{ minHeight: "100vh", background: "#f6f8f7", display: "grid", placeItems: "center", padding: 24 }}>
      <div style={{ width: "100%", maxWidth: 440 }} className="fade-up">
        <Link href="/login" className="brand" style={{ justifyContent: "center", marginBottom: 20 }}>
          <span className="brand-mark">S</span>
          <span>SMBC <span style={{ fontWeight: 500, color: "#8a9a92" }}>Digital</span></span>
        </Link>

        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 10 }}>Buka rekening</div>
          <h2 style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-.6px", margin: "0 0 6px" }}>Buat akun baru</h2>
          <p style={{ fontSize: 14, color: "var(--muted-2)", margin: "0 0 22px" }}>Lengkapi data untuk mulai bertransaksi.</p>

          <form onSubmit={onSubmit} className="stack">
            <Field label="Nama lengkap" error={touched.fullName ? errors.fullName : undefined}>
              <input className={`input ${touched.fullName && errors.fullName ? "input-invalid" : ""}`} value={form.fullName} onChange={set("fullName")} onBlur={blur("fullName")} />
            </Field>
            <Field label="Email" error={touched.email ? errors.email : undefined}>
              <input className={`input ${touched.email && errors.email ? "input-invalid" : ""}`} type="email" value={form.email} onChange={set("email")} onBlur={blur("email")} />
            </Field>
            <Field label="Nomor HP" error={touched.phoneNumber ? errors.phoneNumber : undefined}>
              <input className={`input ${touched.phoneNumber && errors.phoneNumber ? "input-invalid" : ""}`} inputMode="tel" value={form.phoneNumber} onChange={set("phoneNumber")} onBlur={blur("phoneNumber")} />
            </Field>
            <Field label="NIK (opsional)" error={touched.identityNumber ? errors.identityNumber : undefined} hint="16 digit KTP">
              <input className={`input ${touched.identityNumber && errors.identityNumber ? "input-invalid" : ""}`} inputMode="numeric" maxLength={16} value={form.identityNumber} onChange={(e) => setForm({ ...form, identityNumber: e.target.value.replace(/\D/g, "") })} onBlur={blur("identityNumber")} />
            </Field>
            <Field label="Password" error={touched.password ? errors.password : undefined} hint="Minimal 8 karakter">
              <PasswordInput value={form.password} onChange={set("password")} onBlur={blur("password")} autoComplete="new-password" />
            </Field>

            {err && <Alert>{err}</Alert>}

            <button className="btn btn-block btn-lift" disabled={loading}>
              {loading ? <><Spinner /> Memproses…</> : <>Buka rekening <Icon name="arrow_forward" /></>}
            </button>
          </form>
        </div>

        <p style={{ textAlign: "center", fontSize: 13.5, color: "var(--muted-2)", marginTop: 20 }}>
          Sudah punya akun? <Link href="/login" style={{ color: "var(--primary)", fontWeight: 700 }}>Masuk</Link>
        </p>
      </div>
    </div>
  );
}
