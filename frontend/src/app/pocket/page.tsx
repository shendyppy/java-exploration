"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { accountLabel } from "@/lib/account";
import { pickPocketIcon } from "@/lib/pocket-icon";
import { currencyMeta, formatMoney, formatMoneyMinor, toMinorUnits } from "@/lib/money";
import AppShell from "@/components/templates/app-shell";
import { Card, Icon, Spinner } from "@/components/atoms";
import { EmptyState, Field } from "@/components/molecules";
import { Modal } from "@/components/organisms";

type Account = {
  id: number;
  accountNumber: string;
  accountType: string;
  balance: string;
  currency: string;
  name?: string | null;
  category?: string;
  targetAmount?: string | null;
};

export default function PocketPage() {
  const [pockets, setPockets] = useState<Account[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // accountNumber sedang diproses

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  // --- Modal Top Up / Tarik (pengganti window.prompt yang tidak didukung SSR) ---
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveKind, setMoveKind] = useState<"topup" | "withdraw">("topup");
  const [moveAcc, setMoveAcc] = useState<Account | null>(null);
  const [moveAmt, setMoveAmt] = useState("");
  const [moveErr, setMoveErr] = useState<string | null>(null);

  function load() {
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => setPockets(accs.filter((a) => a.category === "POCKET")))
      .catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  async function createPocket() {
    const n = name.trim();
    if (n.length < 2) {
      setFormErr("Nama pocket minimal 2 karakter");
      return;
    }
    setSaving(true);
    setFormErr(null);
    try {
      const tgt = parseInt(target || "0", 10) || 0;
      await api("POST", "/api/accounts", {
        category: "POCKET",
        name: n,
        currency: "IDR",
        targetAmount: tgt > 0 ? tgt : null,
      });
      setOpen(false);
      setName("");
      setTarget("");
      load();
    } catch (e: any) {
      setFormErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  // Buka modal input nominal (bukan window.prompt — prompt() tidak didukung
  // saat render/SSR Next.js dan tidak bisa divalidasi).
  function openMove(p: Account, kind: "topup" | "withdraw") {
    setMoveAcc(p);
    setMoveKind(kind);
    setMoveAmt("");
    setMoveErr(null);
    setMoveOpen(true);
  }

  async function confirmMove() {
    if (!moveAcc) return;
    const amount = parseInt(moveAmt.replace(/\D/g, "") || "0", 10) || 0;
    if (amount < 1) {
      setMoveErr("Nominal minimal Rp 1");
      return;
    }
    setBusy(moveAcc.accountNumber);
    setErr(null);
    setMoveErr(null);
    try {
      await api("POST", `/api/accounts/${moveAcc.accountNumber}/${moveKind}`, { amount });
      setMoveOpen(false);
      load();
    } catch (e: any) {
      setMoveErr(e.message);
    } finally {
      setBusy(null);
    }
  }

  const totalMinor = (pockets ?? []).reduce<bigint>(
    (acc, p) => acc + toMinorUnits(p.balance, currencyMeta(p.currency).fraction),
    0n,
  );

  return (
    <AppShell
      active="pocket"
      title="Pocket"
      sub="Pisahkan uangmu sesuai tujuan — biar nabung nggak kecampur"
    >
      <div style={{ maxWidth: 1080, margin: "0 auto" }} className="stack fade-up">
        {err && (
          <div className="alert alert-error">
            <Icon name="error" />
            <span>{err}</span>
          </div>
        )}

        <div
          className="hero"
          style={{
            padding: "18px 24px",
            display: "flex",
            gap: 26,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <div>
            <div style={{ fontSize: 12.5, color: "rgba(255,255,255,.82)" }}>
              Total di semua Pocket
            </div>
            <div className="tnum" style={{ fontSize: 26, fontWeight: 800 }}>
              {pockets === null ? "…" : formatMoneyMinor(totalMinor, "IDR")}
            </div>
          </div>
          <div style={{ width: 1, alignSelf: "stretch", background: "rgba(255,255,255,.25)" }} />
          <div>
            <div style={{ fontSize: 12.5, color: "rgba(255,255,255,.82)" }}>Jumlah Pocket</div>
            <div className="tnum" style={{ fontSize: 26, fontWeight: 800 }}>
              {pockets?.length ?? 0}
            </div>
          </div>
          <button
            className="btn btn-sm btn-lift"
            style={{ marginLeft: "auto", background: "#fff", color: "var(--primary-hover)" }}
            onClick={() => {
              setName("");
              setTarget("");
              setFormErr(null);
              setOpen(true);
            }}
          >
            <Icon name="add" size={19} /> Buat Pocket
          </button>
        </div>

        {pockets === null ? (
          <Card>
            <p className="muted" style={{ margin: 0 }}>
              Memuat…
            </p>
          </Card>
        ) : pockets.length === 0 ? (
          <Card style={{ display: "grid", placeItems: "center", minHeight: 220 }}>
            <EmptyState
              icon="savings"
              title="Belum ada Pocket"
              desc="Buat pocket pertama untuk memisahkan tabungan tujuanmu."
              action={
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    setName("");
                    setTarget("");
                    setFormErr(null);
                    setOpen(true);
                  }}
                >
                  <Icon name="add" size={18} /> Buat Pocket
                </button>
              }
            />
          </Card>
        ) : (
          <div
            style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 16 }}
            className="dash-cols stagger"
          >
            {pockets.map((p) => {
              const bal = Number(p.balance);
              const tgt = p.targetAmount ? Number(p.targetAmount) : 0;
              const pct = tgt > 0 ? Math.min(100, Math.round((bal / tgt) * 100)) : 0;
              const isBusy = busy === p.accountNumber;
              return (
                <Card key={p.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <div className="cluster" style={{ gap: 12, marginBottom: 10 }}>
                    <span
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 15,
                        background: "var(--primary-soft)",
                        color: "var(--primary)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flex: "none",
                      }}
                    >
                      <Icon name={pickPocketIcon(p.name)} size={25} />
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 800,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {accountLabel(p)}
                      </div>
                      <div className="faint tnum">{p.accountNumber}</div>
                    </div>
                  </div>
                  <div
                    className="tnum"
                    style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-.5px" }}
                  >
                    {formatMoney(p.balance, p.currency)}
                  </div>
                  {tgt > 0 && (
                    <>
                      <div className="faint" style={{ margin: "4px 0 10px" }}>
                        Target {formatMoneyMinor(toMinorUnits(String(tgt), 0), "IDR")} · {pct}%
                        tercapai
                      </div>
                      <div
                        style={{
                          height: 9,
                          background: "#f3eadc",
                          borderRadius: 100,
                          overflow: "hidden",
                          marginBottom: 16,
                        }}
                      >
                        <div
                          style={{
                            height: "100%",
                            borderRadius: 100,
                            background: "linear-gradient(90deg,#fb923c,#ea580c)",
                            width: `${pct}%`,
                            transition: "width .3s ease",
                          }}
                        />
                      </div>
                    </>
                  )}
                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      marginTop: "auto",
                      paddingTop: tgt > 0 ? 0 : 12,
                    }}
                  >
                    <button
                      className="btn btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => openMove(p, "topup")}
                      disabled={isBusy}
                    >
                      {isBusy ? <Spinner /> : <Icon name="add" size={18} />} Top Up
                    </button>
                    <button
                      className="btn btn-outline btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => openMove(p, "withdraw")}
                      disabled={isBusy}
                    >
                      <Icon name="north_east" size={18} /> Tarik
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <p className="faint" style={{ margin: "2px 4px 0" }}>
          Top Up/Tarik memindahkan dana antara Rekening Utama dan pocket — tercatat di Mutasi.
        </p>
      </div>

      <Modal
        open={open}
        onClose={() => !saving && setOpen(false)}
        title="Buat Pocket Baru"
        width={440}
        footer={
          <>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => setOpen(false)}
              disabled={saving}
            >
              Batal
            </button>
            <button
              className="btn btn-sm"
              onClick={createPocket}
              disabled={saving || name.trim().length < 2}
            >
              {saving ? (
                <>
                  <Spinner /> Membuat
                </>
              ) : (
                <>
                  <Icon name="add" size={18} /> Buat pocket
                </>
              )}
            </button>
          </>
        }
      >
        <p className="muted" style={{ margin: "0 0 16px" }}>
          Pocket adalah sub-rekening untuk menabung tujuan tertentu. Rekening utamamu tetap satu.
        </p>
        <div className="stack-sm">
          <Field label="Nama pocket" error={formErr} hint="Maks. 60 karakter">
            <input
              className="input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setFormErr(null);
              }}
              placeholder="mis. Liburan, Darurat, Gadget"
              maxLength={60}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  createPocket();
                }
              }}
            />
          </Field>
          <Field label="Target tabungan (opsional)" hint="Untuk progress bar">
            <div className="input-icon">
              <span className="lead-text">Rp</span>
              <input
                className="input pad-text tnum"
                value={target ? parseInt(target, 10).toLocaleString("id-ID") : ""}
                onChange={(e) => setTarget(e.target.value.replace(/\D/g, "").slice(0, 12))}
                placeholder="mis. 5.000.000"
                inputMode="numeric"
              />
            </div>
          </Field>
        </div>
      </Modal>
      {/* Modal Top Up / Tarik — pengganti window.prompt */}
      <Modal
        open={moveOpen}
        onClose={() => !busy && setMoveOpen(false)}
        title={moveKind === "topup" ? "Top Up Pocket" : "Tarik dari Pocket"}
        width={420}
        footer={
          <>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => setMoveOpen(false)}
              disabled={!!busy}
            >
              Batal
            </button>
            <button className="btn btn-sm" onClick={confirmMove} disabled={!!busy || !moveAmt}>
              {busy ? (
                <>
                  <Spinner /> Memproses
                </>
              ) : (
                <>
                  <Icon name={moveKind === "topup" ? "add" : "north_east"} size={18} /> Konfirmasi
                </>
              )}
            </button>
          </>
        }
      >
        {moveAcc && (
          <div className="stack-sm">
            <div className="faint">
              {moveKind === "topup" ? "Top up ke" : "Tarik dari"}{" "}
              <b style={{ color: "var(--ink)" }}>{accountLabel(moveAcc)}</b>
            </div>
            <div className="faint tnum" style={{ fontSize: 12.5 }}>
              Saldo saat ini: {formatMoney(moveAcc.balance, moveAcc.currency)}
            </div>
            <Field label="Nominal (Rp)" error={moveErr} hint="Dipindahkan dari/ke Rekening Utama">
              <div className="input-icon">
                <span className="lead-text">Rp</span>
                <input
                  className="input pad-text tnum"
                  value={moveAmt ? parseInt(moveAmt, 10).toLocaleString("id-ID") : ""}
                  onChange={(e) => {
                    setMoveAmt(e.target.value.replace(/\D/g, "").slice(0, 12));
                    setMoveErr(null);
                  }}
                  placeholder="mis. 100.000"
                  inputMode="numeric"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      confirmMove();
                    }
                  }}
                />
              </div>
            </Field>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
