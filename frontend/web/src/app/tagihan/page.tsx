"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import AppShell from "@/components/templates/app-shell";
import { Card, Icon, Skeleton, Spinner } from "@/components/atoms";
import { EmptyState } from "@/components/molecules";
import { Modal } from "@/components/organisms";

type Biller = { key: string; label: string; sub: string; idLabel: string; sampleAmount: string };
type Inquiry = {
  biller: string;
  billerLabel: string;
  customerId: string;
  customerName: string;
  period: string;
  amount: string;
};
type Payment = {
  id: number;
  biller: string;
  billerLabel: string;
  customerId: string;
  amount: string;
  period: string;
  createdAt: string;
};

// Ikon/warna per biller (FE concern), fallback default.
const STYLE: Record<string, { icon: string; col: string; bg: string }> = {
  PLN: { icon: "bolt", col: "#e8a33d", bg: "#fdf2e3" },
  PULSA: { icon: "smartphone", col: "#ea580c", bg: "#fef0e3" },
  BPJS: { icon: "health_and_safety", col: "#16a34a", bg: "#e9f6ec" },
  INTERNET: { icon: "wifi", col: "#3b82f6", bg: "#eaf1fe" },
  PDAM: { icon: "water_drop", col: "#0fa8a0", bg: "#e6f5f3" },
  EDUCATION: { icon: "school", col: "#7c5cf6", bg: "#f0edfc" },
};
const st = (k: string) => STYLE[k] ?? { icon: "receipt_long", col: "#ea580c", bg: "#fef0e3" };

export default function TagihanPage() {
  const [billers, setBillers] = useState<Biller[] | null>(null);
  const [history, setHistory] = useState<Payment[] | null>(null);

  // Modal state
  const [sel, setSel] = useState<Biller | null>(null);
  const [id, setId] = useState("");
  const [inquiry, setInquiry] = useState<Inquiry | null>(null);
  const [paid, setPaid] = useState<Inquiry | null>(null); // hasil pembayaran (tampilan sukses)
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function loadHistory() {
    api<Payment[]>("GET", "/api/bills/me")
      .then(setHistory)
      .catch(() => setHistory([]));
  }
  useEffect(() => {
    api<Biller[]>("GET", "/api/bills/billers")
      .then(setBillers)
      .catch(() => setBillers([]));
    loadHistory();
  }, []);

  function open(b: Biller) {
    setSel(b);
    setId("");
    setInquiry(null);
    setPaid(null);
    setErr(null);
  }
  function close() {
    if (!busy) setSel(null);
  }

  async function cek() {
    if (!sel) return;
    setBusy(true);
    setErr(null);
    setInquiry(null);
    try {
      setInquiry(
        await api<Inquiry>("POST", "/api/bills/inquiry", { biller: sel.key, customerId: id }),
      );
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    if (!sel || !inquiry) return;
    setBusy(true);
    setErr(null);
    try {
      await api("POST", "/api/bills/pay", { biller: sel.key, customerId: id });
      setPaid(inquiry);
      loadHistory();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell active="tagihan" title="Bayar Tagihan" sub="PLN, pulsa, BPJS, dan lainnya">
      <div style={{ maxWidth: 900, margin: "0 auto" }} className="stack fade-up">
        <h2 style={{ fontSize: 20, margin: 0 }}>Semua tagihan, beres dari satu tempat</h2>
        {billers === null ? (
          <div
            style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14 }}
            className="dash-cols"
          >
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} h={110} style={{ borderRadius: 18 }} />
            ))}
          </div>
        ) : (
          <div
            style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14 }}
            className="dash-cols stagger"
          >
            {billers.map((b) => (
              <button
                key={b.key}
                onClick={() => open(b)}
                className="card"
                style={{
                  cursor: "pointer",
                  textAlign: "left",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  padding: 20,
                }}
              >
                <span
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 14,
                    background: st(b.key).bg,
                    color: st(b.key).col,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name={st(b.key).icon} size={24} />
                </span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{b.label}</div>
                  <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{b.sub}</div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Riwayat tagihan (data asli) */}
        <Card>
          <h3 style={{ fontSize: 15, marginBottom: 12 }}>Riwayat tagihan</h3>
          {history === null ? (
            <div className="stack-sm">
              <Skeleton h={44} />
              <Skeleton h={44} />
            </div>
          ) : history.length === 0 ? (
            <EmptyState
              icon="receipt_long"
              title="Belum ada pembayaran"
              desc="Tagihan yang kamu bayar akan tampil di sini."
            />
          ) : (
            <div className="stack-sm">
              {history.map((h) => (
                <div className="txn" key={h.id}>
                  <span
                    className="txn-icon"
                    style={{ background: st(h.biller).bg, color: st(h.biller).col }}
                  >
                    <Icon name={st(h.biller).icon} size={21} />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{h.billerLabel}</div>
                    <div className="faint tnum">
                      {h.customerId} · {h.period}
                    </div>
                  </div>
                  <div className="txn-amt tnum" style={{ color: "var(--coral)" }}>
                    − {formatMoney(h.amount, "IDR")}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Modal bayar tagihan */}
      <Modal
        open={!!sel}
        onClose={close}
        width={460}
        title={
          sel ? (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 11 }}>
              <span
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  background: st(sel.key).bg,
                  color: st(sel.key).col,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name={st(sel.key).icon} size={21} />
              </span>
              {sel.label}
            </span>
          ) : (
            ""
          )
        }
        footer={
          sel && !paid ? (
            <>
              <button className="btn btn-outline btn-sm" onClick={close} disabled={busy}>
                Batal
              </button>
              {inquiry ? (
                <button className="btn btn-sm" onClick={pay} disabled={busy}>
                  {busy ? (
                    <>
                      <Spinner /> Memproses
                    </>
                  ) : (
                    <>Bayar {formatMoney(inquiry.amount, "IDR")}</>
                  )}
                </button>
              ) : (
                <button className="btn btn-sm" onClick={cek} disabled={busy || id.length < 6}>
                  {busy ? (
                    <>
                      <Spinner /> Mengecek
                    </>
                  ) : (
                    "Cek tagihan"
                  )}
                </button>
              )}
            </>
          ) : sel && paid ? (
            <button className="btn btn-sm" onClick={close}>
              Selesai
            </button>
          ) : undefined
        }
      >
        {sel && !paid && (
          <>
            <p className="muted" style={{ margin: "0 0 16px" }}>
              {sel.sub}
            </p>
            <label className="label" style={{ display: "block", marginBottom: 8 }}>
              {sel.idLabel}
            </label>
            <input
              className="input tnum"
              value={id}
              onChange={(e) => {
                setId(e.target.value.replace(/\D/g, "").slice(0, 16));
                setInquiry(null);
                setErr(null);
              }}
              placeholder="Nomor pelanggan"
              inputMode="numeric"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && !inquiry && id.length >= 6) {
                  e.preventDefault();
                  cek();
                }
              }}
            />
            {err && (
              <div className="alert alert-error" style={{ marginTop: 14 }}>
                <Icon name="error" />
                <span>{err}</span>
              </div>
            )}
            {inquiry && (
              <div
                className="recipient"
                style={{ display: "block", marginTop: 18, padding: "16px 18px" }}
              >
                <div className="between" style={{ padding: "6px 0" }}>
                  <span className="muted">Nama Pelanggan</span>
                  <span style={{ fontWeight: 700, fontSize: 13.5 }}>{inquiry.customerName}</span>
                </div>
                <div className="between" style={{ padding: "6px 0" }}>
                  <span className="muted">Periode</span>
                  <span style={{ fontWeight: 600, fontSize: 13.5 }}>{inquiry.period}</span>
                </div>
                <div
                  className="between"
                  style={{
                    padding: "8px 0 0",
                    borderTop: "1px dashed var(--primary-soft-border)",
                    marginTop: 6,
                  }}
                >
                  <span className="muted">Total Tagihan</span>
                  <span className="tnum" style={{ fontWeight: 800, fontSize: 19 }}>
                    {formatMoney(inquiry.amount, "IDR")}
                  </span>
                </div>
              </div>
            )}
          </>
        )}
        {sel && paid && (
          <div style={{ textAlign: "center", padding: "8px 0 4px" }}>
            <div
              style={{
                width: 80,
                height: 80,
                borderRadius: "50%",
                background: "#e9f6ec",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 18px",
              }}
            >
              <Icon name="check_circle" size={48} color="#16a34a" />
            </div>
            <h3 style={{ fontSize: 21, margin: 0 }}>Tagihan Lunas!</h3>
            <div style={{ fontSize: 13.5, color: "var(--muted)", margin: "6px 0 16px" }}>
              {sel.label} · {paid.period}
            </div>
            <div className="tnum" style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-1px" }}>
              {formatMoney(paid.amount, "IDR")}
            </div>
            <div className="faint" style={{ marginTop: 10 }}>
              Saldo Rekening Utama sudah terpotong & tercatat di Mutasi.
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
