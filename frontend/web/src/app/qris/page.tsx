"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { accountLabel } from "@/lib/account";
import { formatMoney } from "@/lib/money";
import AppShell from "@/components/templates/app-shell";
import { Card, Icon } from "@/components/atoms";

type Account = {
  id: number;
  accountNumber: string;
  name?: string | null;
  category?: string;
  accountType?: string;
};

const PRESETS = [25000, 38000, 50000];
const MERCHANT = { name: "Kopi Kina Senopati", nmid: "9360012345" }; // merchant contoh utk simulasi

export default function QrisPage() {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [amount, setAmount] = useState("");
  const [sources, setSources] = useState<Account[]>([]);
  const [srcNo, setSrcNo] = useState<string>("");

  useEffect(() => {
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => {
        setSources(accs);
        const main = accs.find((a) => a.category !== "POCKET") ?? accs[0];
        if (main) setSrcNo(main.accountNumber);
      })
      .catch(() => {});
  }, []);

  const amt = parseInt(amount || "0", 10) || 0;
  const srcName = sources.find((s) => s.accountNumber === srcNo);

  return (
    <AppShell active="qris" title="Scan QRIS" sub="Bayar apa aja tinggal scan">
      <div style={{ maxWidth: 980, margin: "0 auto" }} className="fade-up">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 400px",
            gap: 32,
            alignItems: "center",
          }}
          className="dash-cols"
        >
          {/* Value prop */}
          <div>
            <span
              className="badge"
              style={{
                background: "var(--primary-soft)",
                color: "var(--primary-dark)",
                marginBottom: 16,
              }}
            >
              <Icon name="science" size={14} /> Simulasi pembayaran
            </span>
            <div
              style={{
                fontSize: 30,
                fontWeight: 800,
                letterSpacing: "-.8px",
                lineHeight: 1.15,
                marginBottom: 14,
              }}
            >
              Scan QRIS, bayar
              <br />
              dalam hitungan detik
            </div>
            <p
              style={{
                fontSize: 15,
                lineHeight: 1.65,
                color: "var(--muted-2)",
                margin: "0 0 24px",
                maxWidth: 420,
              }}
            >
              Arahkan ke kode QRIS merchant mana pun — warung, kafe, parkir. Bayar dari Saldo Utama
              atau Pocket. (Alur di samping adalah simulasi, tidak memotong saldo asli.)
            </p>
            {[
              {
                ic: "center_focus_strong",
                bg: "var(--primary-soft)",
                col: "var(--primary-hover)",
                t: "Scan otomatis <1 detik",
                s: "Deteksi kode QRIS terbaru, termasuk QRIS Tuntas",
              },
              {
                ic: "savings",
                bg: "#e6f5f3",
                col: "#0fa8a0",
                t: "Bayar dari Pocket",
                s: "Misal: jajan kopi otomatis potong Pocket “Jajan”",
              },
              {
                ic: "verified_user",
                bg: "#f0edfc",
                col: "#7c5cf6",
                t: "Aman & terverifikasi",
                s: "Nama merchant selalu dicek sebelum bayar",
              },
            ].map((f) => (
              <div
                key={f.t}
                style={{
                  display: "flex",
                  gap: 13,
                  alignItems: "flex-start",
                  marginBottom: 14,
                  maxWidth: 420,
                }}
              >
                <span
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 11,
                    background: f.bg,
                    color: f.col,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: "none",
                  }}
                >
                  <Icon name={f.ic} size={20} />
                </span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{f.t}</div>
                  <div style={{ fontSize: 13, color: "var(--muted)" }}>{f.s}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Panel simulasi */}
          <Card
            className="card-pad-lg"
            style={{ minHeight: 440, display: "flex", flexDirection: "column" }}
          >
            {step === 0 && (
              <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                <h3 style={{ fontSize: 15, textAlign: "center", marginBottom: 16 }}>
                  Arahkan kamera ke kode QRIS
                </h3>
                <div
                  style={{
                    position: "relative",
                    flex: 1,
                    borderRadius: 18,
                    background: "linear-gradient(160deg,#241e16,#0d0b08)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    minHeight: 240,
                  }}
                >
                  <div
                    style={{
                      width: 180,
                      height: 180,
                      background: "#fff",
                      borderRadius: 18,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="qr_code_2" size={130} color="#291d11" />
                  </div>
                  {(["tl", "tr", "bl", "br"] as const).map((c) => (
                    <div
                      key={c}
                      style={
                        {
                          position: "absolute",
                          width: 34,
                          height: 34,
                          [c.includes("t") ? "top" : "bottom"]: 16,
                          [c.includes("l") ? "left" : "right"]: 16,
                          [`border${c.includes("t") ? "Top" : "Bottom"}`]: "4px solid #f97316",
                          [`border${c.includes("l") ? "Left" : "Right"}`]: "4px solid #f97316",
                          borderRadius:
                            c === "tl"
                              ? "10px 0 0 0"
                              : c === "tr"
                                ? "0 10px 0 0"
                                : c === "bl"
                                  ? "0 0 0 10px"
                                  : "0 0 10px 0",
                        } as any
                      }
                    />
                  ))}
                </div>
                <button
                  className="btn btn-block btn-lift"
                  style={{ marginTop: 16 }}
                  onClick={() => setStep(1)}
                >
                  <Icon name="center_focus_strong" size={20} /> Simulasikan Scan
                </button>
              </div>
            )}

            {step === 1 && (
              <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                <div className="recipient" style={{ marginBottom: 18 }}>
                  <span className="avatar-round">
                    <Icon name="storefront" size={22} color="#fff" />
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 15, fontWeight: 800 }}>{MERCHANT.name}</div>
                    <div className="faint">QRIS · NMID {MERCHANT.nmid}</div>
                  </div>
                  <Icon name="verified" size={22} color="#16a34a" />
                </div>
                <label className="label" style={{ marginBottom: 8 }}>
                  Nominal Pembayaran
                </label>
                <div className="input-icon" style={{ marginBottom: 10 }}>
                  <span className="lead-text">Rp</span>
                  <input
                    className="input input-lg pad-text tnum"
                    value={amt ? amt.toLocaleString("id-ID") : ""}
                    onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 9))}
                    placeholder="0"
                    inputMode="numeric"
                  />
                </div>
                <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
                  {PRESETS.map((p) => (
                    <button
                      key={p}
                      className="chip"
                      style={{ flex: 1 }}
                      onClick={() => setAmount(String(p))}
                    >
                      {p / 1000} rb
                    </button>
                  ))}
                </div>
                <label className="label" style={{ marginBottom: 8 }}>
                  Sumber Dana
                </label>
                <select
                  className="input"
                  value={srcNo}
                  onChange={(e) => setSrcNo(e.target.value)}
                  style={{ marginBottom: 18 }}
                >
                  {sources.map((s) => (
                    <option key={s.id} value={s.accountNumber}>
                      {accountLabel(s)} · {s.accountNumber}
                    </option>
                  ))}
                </select>
                <div style={{ display: "flex", gap: 10, marginTop: "auto" }}>
                  <button className="btn btn-outline" onClick={() => setStep(0)}>
                    <Icon name="arrow_back" size={20} />
                  </button>
                  <button
                    className="btn btn-lift"
                    style={{ flex: 1 }}
                    disabled={!amt}
                    onClick={() => setStep(2)}
                  >
                    Bayar Sekarang
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    width: 84,
                    height: 84,
                    borderRadius: "50%",
                    background: "#e9f6ec",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name="check_circle" size={48} color="#16a34a" />
                </div>
                <div style={{ fontSize: 21, fontWeight: 800, marginTop: 18 }}>
                  Pembayaran Berhasil!
                </div>
                <div className="faint" style={{ marginTop: 4 }}>
                  {MERCHANT.name}
                </div>
                <div
                  className="tnum"
                  style={{ fontSize: 30, fontWeight: 800, marginTop: 12, letterSpacing: "-.7px" }}
                >
                  {formatMoney(String(amt), "IDR")}
                </div>
                <div style={{ marginTop: 12 }}>
                  <span
                    className="badge"
                    style={{ background: "var(--primary-soft)", color: "var(--primary-dark)" }}
                  >
                    <Icon name="science" size={14} /> Simulasi · saldo tidak berubah
                  </span>
                </div>
                <div className="faint tnum" style={{ marginTop: 14 }}>
                  Dari {srcName ? accountLabel(srcName) : "Saldo Utama"}
                </div>
                <button
                  className="btn btn-dark"
                  style={{ marginTop: 24, width: "100%" }}
                  onClick={() => {
                    setStep(0);
                    setAmount("");
                  }}
                >
                  Selesai
                </button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
