"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import { initials } from "@/lib/auth";
import AppShell from "@/components/templates/app-shell";
import { Card, Icon, Skeleton, Spinner } from "@/components/atoms";
import { EmptyState } from "@/components/molecules";

// Kontak = daftar teman contoh (bukan user asli). Patungan-nya tersimpan di BE.
const FRIENDS = [
  { name: "Sari Wijaya", sub: "Nabunk · @sariw", bg: "#0fa8a0" },
  { name: "Budi Santoso", sub: "Nabunk · @budis", bg: "#7c5cf6" },
  { name: "Ahmad Rizki", sub: "Nabunk · @arizki", bg: "#e8a33d" },
  { name: "Dewi Lestari", sub: "Nabunk · @dewil", bg: "#de3b2b" },
  { name: "Maya Anggraini", sub: "Nabunk · @mayaa", bg: "#3b82f6" },
];

type Split = {
  id: number;
  name: string;
  totalAmount: string;
  participantCount: number;
  perPerson: string;
  paidCount: number;
  settled: boolean;
};

export default function SplitPage() {
  const [name, setName] = useState("");
  const [total, setTotal] = useState("");
  const [sel, setSel] = useState<Record<number, boolean>>({});
  const [list, setList] = useState<Split[] | null>(null);
  const [busy, setBusy] = useState<number | "create" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  function load() {
    api<Split[]>("GET", "/api/splits/me")
      .then(setList)
      .catch(() => setList([]));
  }
  useEffect(load, []);

  const count = Object.values(sel).filter(Boolean).length;
  const totalNum = parseInt(total || "0", 10) || 0;
  const perPerson = totalNum && count ? Math.ceil(totalNum / (count + 1)) : 0;

  async function send() {
    if (!name.trim()) {
      setMsg("Kasih nama tagihannya dulu ya");
      return;
    }
    if (!totalNum || !count) {
      setMsg("Isi total dan pilih minimal 1 teman");
      return;
    }
    setBusy("create");
    setMsg(null);
    try {
      await api("POST", "/api/splits", {
        name: name.trim(),
        totalAmount: totalNum,
        participantCount: count + 1,
      });
      setName("");
      setTotal("");
      setSel({});
      load();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(null);
    }
  }

  async function markPaid(id: number) {
    setBusy(id);
    try {
      await api("POST", `/api/splits/${id}/mark-paid`);
      load();
    } catch {
      /* abaikan */
    } finally {
      setBusy(null);
    }
  }

  return (
    <AppShell active="split" title="Split Bill" sub="Patungan tanpa drama">
      <div style={{ maxWidth: 980, margin: "0 auto" }} className="fade-up">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.2fr 1fr",
            gap: 20,
            alignItems: "start",
          }}
          className="dash-cols"
        >
          {/* Form */}
          <Card className="card-pad-lg">
            <h2 style={{ fontSize: 18, marginBottom: 4 }}>Patungan baru</h2>
            <p className="muted" style={{ margin: "0 0 22px" }}>
              Bagi rata tagihan, kirim permintaan bayar ke teman.
            </p>

            <label className="label" style={{ display: "block", marginBottom: 8 }}>
              Nama tagihan
            </label>
            <input
              className="input"
              style={{ marginBottom: 16 }}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setMsg(null);
              }}
              placeholder="mis. Makan malam Sabtu"
            />

            <label className="label" style={{ display: "block", marginBottom: 8 }}>
              Total tagihan
            </label>
            <div className="input-icon" style={{ marginBottom: 18 }}>
              <span className="lead-text">Rp</span>
              <input
                className="input pad-text tnum"
                style={{ height: 56, fontSize: 22, fontWeight: 800 }}
                value={totalNum ? totalNum.toLocaleString("id-ID") : ""}
                onChange={(e) => {
                  setTotal(e.target.value.replace(/\D/g, "").slice(0, 10));
                  setMsg(null);
                }}
                placeholder="0"
                inputMode="numeric"
              />
            </div>

            <label className="label" style={{ display: "block", marginBottom: 8 }}>
              Ajak teman ({count} dipilih)
            </label>
            <div className="stack-sm" style={{ marginBottom: 18 }}>
              {FRIENDS.map((f, i) => {
                const on = !!sel[i];
                return (
                  <button
                    key={f.name}
                    onClick={() => {
                      setSel((s) => ({ ...s, [i]: !s[i] }));
                      setMsg(null);
                    }}
                    className="rcp-item"
                    style={{
                      borderColor: on ? "var(--primary)" : "var(--border)",
                      background: on ? "var(--primary-soft)" : "var(--surface)",
                    }}
                  >
                    <span
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: "50%",
                        background: f.bg,
                        color: "#fff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 700,
                        fontSize: 13,
                        flex: "none",
                      }}
                    >
                      {initials(f.name)}
                    </span>
                    <span style={{ flex: 1, textAlign: "left" }}>
                      <span style={{ display: "block", fontSize: 13.5, fontWeight: 700 }}>
                        {f.name}
                      </span>
                      <span style={{ display: "block", fontSize: 11.5, color: "var(--muted)" }}>
                        {f.sub}
                      </span>
                    </span>
                    <Icon
                      name={on ? "check_circle" : "radio_button_unchecked"}
                      size={21}
                      color={on ? "var(--primary-hover)" : "#d6c9b8"}
                    />
                  </button>
                );
              })}
            </div>

            <div className="card-inset between" style={{ marginBottom: 18 }}>
              <div className="muted">Per orang (termasuk kamu)</div>
              <div
                className="tnum"
                style={{ fontSize: 20, fontWeight: 800, color: "var(--primary-hover)" }}
              >
                {perPerson ? formatMoney(String(perPerson), "IDR") : "Rp 0"}
              </div>
            </div>

            {msg && (
              <div className="alert alert-error" style={{ marginBottom: 14 }}>
                <Icon name="error" />
                <span>{msg}</span>
              </div>
            )}
            <button className="btn btn-block btn-lift" onClick={send} disabled={busy === "create"}>
              {busy === "create" ? (
                <>
                  <Spinner /> Mengirim
                </>
              ) : (
                <>
                  <Icon name="send" size={20} /> Kirim permintaan
                </>
              )}
            </button>
          </Card>

          {/* Patungan berjalan (data asli) */}
          <Card className="card-pad-lg">
            <h3 style={{ fontSize: 15, marginBottom: 14 }}>Patungan berjalan</h3>
            {list === null ? (
              <div className="stack-sm">
                <Skeleton h={70} />
                <Skeleton h={70} />
              </div>
            ) : list.length === 0 ? (
              <EmptyState
                icon="group"
                title="Belum ada patungan"
                desc="Patungan yang kamu buat akan tampil di sini."
              />
            ) : (
              <div className="stack-sm stagger">
                {list.map((s) => {
                  const pct = Math.round((s.paidCount / s.participantCount) * 100);
                  return (
                    <div
                      key={s.id}
                      style={{
                        border: "1px solid var(--border)",
                        borderRadius: 15,
                        padding: "14px 16px",
                      }}
                    >
                      <div className="between" style={{ marginBottom: 8 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 700 }}>{s.name}</div>
                        <span
                          className={`badge ${s.settled ? "badge-success" : ""}`}
                          style={s.settled ? {} : { background: "#fdf2e3", color: "#b7791f" }}
                        >
                          {s.settled ? "Selesai" : `${s.paidCount}/${s.participantCount} bayar`}
                        </span>
                      </div>
                      <div className="faint" style={{ marginBottom: 8 }}>
                        {formatMoney(s.totalAmount, "IDR")} · {s.participantCount} orang ·{" "}
                        {formatMoney(s.perPerson, "IDR")}/orang
                      </div>
                      <div
                        style={{
                          height: 6,
                          background: "#f3eadc",
                          borderRadius: 100,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            height: "100%",
                            background: "#16a34a",
                            borderRadius: 100,
                            width: `${pct}%`,
                            transition: "width .3s ease",
                          }}
                        />
                      </div>
                      <div className="between" style={{ marginTop: 8 }}>
                        <div className="faint">
                          {s.paidCount} dari {s.participantCount} orang sudah bayar
                        </div>
                        {!s.settled && (
                          <button
                            className="link-btn"
                            style={{ fontSize: 12.5 }}
                            onClick={() => markPaid(s.id)}
                            disabled={busy === s.id}
                          >
                            {busy === s.id ? "…" : "Tandai lunas"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
