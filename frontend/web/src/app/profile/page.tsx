"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { getUser, initials, saveSession, SessionUser } from "@/lib/auth";
import { brand } from "@/lib/brand";
import AppShell from "@/components/templates/app-shell";
import { Card, Icon, Spinner } from "@/components/atoms";
import { Alert, Field } from "@/components/molecules";

// Preferensi keamanan/tampilan = pilihan user, disimpan lokal (belum ada endpoint).
const PREF_KEY = "nabunk.prefs";
type Prefs = { face: boolean; notif: boolean; quick: boolean; promo: boolean };
const DEFAULT_PREFS: Prefs = { face: true, notif: true, quick: false, promo: true };
const TOGGLES: { k: keyof Prefs; label: string; sub: string; icon: string }[] = [
  { k: "face", label: "Login Biometrik", sub: "Face ID / sidik jari", icon: "fingerprint" },
  {
    k: "notif",
    label: "Notifikasi Transaksi",
    sub: "Push & email real-time",
    icon: "notifications_active",
  },
  { k: "quick", label: "Transfer Cepat", sub: "Lewati OTP di bawah Rp 100 rb", icon: "bolt" },
  { k: "promo", label: "Info Promo", sub: "Penawaran & cashback", icon: "campaign" },
];

function loadPrefs(): Prefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(window.localStorage.getItem(PREF_KEY) || "{}") };
  } catch {
    return DEFAULT_PREFS;
  }
}

export default function ProfilePage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [joinedAt, setJoinedAt] = useState<string | null>(null);

  useEffect(() => {
    setUser(getUser());
    setPrefs(loadPrefs());
    // joinedAt tidak ada di session → ambil dari BE.
    api<{ joinedAt?: string }>("GET", "/api/users/me")
      .then((u) => setJoinedAt(u.joinedAt ?? null))
      .catch(() => {});
  }, []);

  function startEdit() {
    setErr(null);
    setName(user?.fullName ?? "");
    setEmail(user?.email ?? "");
    setPhone(user?.phoneNumber ?? "");
    setEditing(true);
  }

  async function save() {
    setSaving(true);
    setErr(null);
    try {
      // PUT merotate token (email claim bisa berubah) → simpan token + user baru.
      const res = await api<{ accessToken: string; refreshToken: string; user: SessionUser }>(
        "PUT",
        "/api/users/me",
        { fullName: name.trim(), email: email.trim(), phoneNumber: phone.trim() },
      );
      saveSession(res.accessToken, res.user);
      setUser(res.user);
      setEditing(false);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  function toggle(k: keyof Prefs) {
    setPrefs((p) => {
      const next = { ...p, [k]: !p[k] };
      window.localStorage.setItem(PREF_KEY, JSON.stringify(next));
      return next;
    });
  }

  return (
    <AppShell active="profile" title="Profil Saya" sub="Kelola akun & keamanan">
      <div style={{ maxWidth: 820, margin: "0 auto" }} className="stack fade-up">
        {/* Header profil */}
        <Card style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
          <div
            className="avatar-sq"
            style={{ width: 78, height: 78, borderRadius: 22, fontSize: 28 }}
          >
            {initials(user?.fullName)}
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-.4px" }}>
              {user?.fullName ?? "—"}
            </div>
            <div style={{ fontSize: 14, color: "var(--muted)", wordBreak: "break-all" }}>
              {user?.email}
              {joinedAt && <> · Pengguna sejak {new Date(joinedAt).getFullYear()}</>}
            </div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                marginTop: 8,
                background: "var(--primary-soft)",
                color: "var(--primary-dark)",
                fontSize: 12,
                fontWeight: 700,
                padding: "4px 11px",
                borderRadius: 100,
              }}
            >
              <Icon name="verified" size={15} /> Terverifikasi · {brand.name}+
            </div>
          </div>
          {!editing && (
            <button className="btn btn-outline btn-sm" onClick={startEdit}>
              <Icon name="edit" size={18} /> Edit Profil
            </button>
          )}
        </Card>

        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}
          className="dash-cols"
        >
          {/* Informasi pribadi */}
          <Card>
            <h3 style={{ fontSize: 15, marginBottom: 16 }}>Informasi Pribadi</h3>
            {editing ? (
              <div className="stack-sm fade-up" key="edit">
                {err && <Alert>{err}</Alert>}
                <Field label="Nama lengkap">
                  <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
                </Field>
                <Field label="Email">
                  <input
                    className="input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                <Field label="Nomor telepon" hint="Format internasional, mis. +62812xxxxxxx">
                  <input
                    className="input tnum"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </Field>
                <div className="faint">
                  Email/telepon yang berubah akan memvalidasi keunikan & merotate token login.
                </div>
                <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
                  <button
                    className="btn btn-outline btn-sm"
                    onClick={() => setEditing(false)}
                    disabled={saving}
                  >
                    Batal
                  </button>
                  <button className="btn btn-sm" onClick={save} disabled={saving}>
                    {saving ? (
                      <>
                        <Spinner /> Menyimpan
                      </>
                    ) : (
                      "Simpan perubahan"
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="fade-up" key="view">
                <div className="srow">
                  <span className="k">Nama lengkap</span>
                  <span className="v">{user?.fullName || "—"}</span>
                </div>
                <div className="srow">
                  <span className="k">Email</span>
                  <span className="v" style={{ wordBreak: "break-all" }}>
                    {user?.email || "—"}
                  </span>
                </div>
                <div className="srow">
                  <span className="k">Nomor telepon</span>
                  <span className="v tnum">{user?.phoneNumber || "—"}</span>
                </div>
                <div className="srow">
                  <span className="k">Tipe akun</span>
                  <span className="v">Personal · {brand.name}+</span>
                </div>
              </div>
            )}
          </Card>

          {/* Keamanan & preferensi */}
          <Card>
            <h3 style={{ fontSize: 15, marginBottom: 8 }}>Keamanan & Preferensi</h3>
            {TOGGLES.map((t) => {
              const on = prefs[t.k];
              return (
                <div
                  key={t.k}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 13,
                    padding: "13px 0",
                    borderBottom: "1px solid var(--line)",
                  }}
                >
                  <span
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 11,
                      background: "var(--surface-soft)",
                      color: "var(--primary-dark)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flex: "none",
                    }}
                  >
                    <Icon name={t.icon} size={21} />
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{t.label}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>{t.sub}</div>
                  </div>
                  <button
                    aria-label={t.label}
                    onClick={() => toggle(t.k)}
                    style={{
                      width: 46,
                      height: 26,
                      borderRadius: 100,
                      border: "none",
                      cursor: "pointer",
                      background: on ? "var(--primary)" : "#e0d3c0",
                      position: "relative",
                      transition: "background .2s",
                    }}
                  >
                    <span
                      style={{
                        position: "absolute",
                        top: 3,
                        left: on ? 23 : 3,
                        width: 20,
                        height: 20,
                        borderRadius: "50%",
                        background: "#fff",
                        transition: "left .2s",
                        boxShadow: "0 1px 3px rgba(0,0,0,.2)",
                      }}
                    />
                  </button>
                </div>
              );
            })}
            <div className="faint" style={{ marginTop: 12 }}>
              Preferensi tersimpan di perangkat ini.
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
