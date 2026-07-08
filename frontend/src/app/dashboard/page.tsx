"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { accountLabel } from "@/lib/account";
import { currencyMeta, formatMoneyMinor, toMinorUnits } from "@/lib/money";
import AppShell from "@/components/templates/app-shell";
import { Card, Icon, Skeleton, Spinner } from "@/components/atoms";
import { Alert, EmptyState, Field, Panel } from "@/components/molecules";
import { Modal } from "@/components/organisms";

type Account = { id: number; accountNumber: string; accountType: string; status: string; balance: string; currency: string; name?: string | null; category?: "MAIN" | "POCKET" };
type CardT = { id: number; maskedNumber: string; network: string; cardType: string; productName: string; holderName: string; expiry: string; status: string };
type Txn = { id: number; type: string; amount: string; counterpartyAccount: string; description: string | null; createdAt: string };
type SpendPoint = { label: string; total: string; month: number; year: number };
type Page<T> = { content: T[] };

// Format ringkas untuk grafik/ringkasan: "Rp 3,2 jt".
function compactIDR(v: string | number): string {
  const n = typeof v === "number" ? v : Number(v);
  if (n >= 1e9) return `Rp ${(n / 1e9).toFixed(1).replace(".", ",")} M`;
  if (n >= 1e6) return `Rp ${(n / 1e6).toFixed(1).replace(".", ",")} jt`;
  if (n >= 1e3) return `Rp ${Math.round(n / 1e3)} rb`;
  return `Rp ${Math.round(n)}`;
}

export default function DashboardPage() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [cards, setCards] = useState<CardT[] | null>(null);
  const [spending, setSpending] = useState<SpendPoint[] | null>(null);
  const [recent, setRecent] = useState<Txn[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [hideBalance, setHideBalance] = useState(false);
  // --- buat pocket (modal konfirmasi + nama) ---
  const [pocketOpen, setPocketOpen] = useState(false);
  const [pocketName, setPocketName] = useState("");
  const [pocketSaving, setPocketSaving] = useState(false);
  const [pocketErr, setPocketErr] = useState<string | null>(null);

  function load() {
    api<CardT[]>("GET", "/api/cards/me").then(setCards).catch(() => setCards([]));
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => {
        setAccounts(accs);
        const primary = accs[0]?.accountNumber;
        if (primary) {
          api<Page<Txn>>("GET", `/api/accounts/${primary}/transactions?page=0&size=3`).then((p) => setRecent(p.content)).catch(() => setRecent([]));
          api<SpendPoint[]>("GET", `/api/accounts/${primary}/spending?months=6`).then(setSpending).catch(() => setSpending([]));
        } else { setRecent([]); setSpending([]); }
      })
      .catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  const totals = useMemo(() => {
    const map = new Map<string, bigint>();
    (accounts ?? []).forEach((a) => { const f = currencyMeta(a.currency).fraction; map.set(a.currency, (map.get(a.currency) ?? 0n) + toMinorUnits(a.balance, f)); });
    return [...map.entries()];
  }, [accounts]);

  async function createPocket() {
    const name = pocketName.trim();
    if (name.length < 2) { setPocketErr("Nama pocket minimal 2 karakter"); return; }
    setPocketSaving(true); setPocketErr(null);
    try {
      await api("POST", "/api/accounts", { category: "POCKET", name, currency: "IDR" });
      setPocketOpen(false); setPocketName(""); setPocketErr(null); load();
    } catch (e: any) { setPocketErr(e.message); } finally { setPocketSaving(false); }
  }

  function closePocket() {
    setPocketOpen(false); setPocketName(""); setPocketErr(null);
  }

  const mask = (s: string) => (hideBalance ? "•••••••" : s);
  const card = cards?.[0] ?? null;
  const mainCount = (accounts ?? []).filter((a) => a.category !== "POCKET").length;
  const pocketCount = (accounts ?? []).filter((a) => a.category === "POCKET").length;

  // Grafik: nilai numerik + % perubahan bulan ini vs bulan lalu.
  const chart = (spending ?? []).map((p) => ({ label: p.label, val: Number(p.total) }));
  const maxVal = Math.max(1, ...chart.map((c) => c.val));
  const thisMonth = chart.length ? chart[chart.length - 1].val : 0;
  const prevMonth = chart.length > 1 ? chart[chart.length - 2].val : 0;
  const pct = prevMonth > 0 ? Math.round(((thisMonth - prevMonth) / prevMonth) * 100) : 0;

  return (
    <AppShell active="dashboard" title="Dashboard" sub="Ringkasan keuangan Anda hari ini">
      <div style={{ maxWidth: 1180, margin: "0 auto" }} className="stack fade-up">
        {err && <Alert>{err}</Alert>}

        {/* Balance hero + debit card */}
        <div style={{ display: "grid", gridTemplateColumns: "1.55fr 1fr", gap: 20, alignItems: "stretch" }} className="dash-cols">
          <div className="hero">
            <div className="hero-blob" style={{ right: -60, top: -60, width: 220, height: 220 }} />
            <div className="hero-blob" style={{ right: 60, bottom: -90, width: 180, height: 180, background: "rgba(255,255,255,.05)" }} />
            <div className="between" style={{ position: "relative", zIndex: 2 }}>
              <div style={{ fontSize: 14, color: "rgba(255,255,255,.82)" }}>Total Saldo{accounts ? ` · ${mainCount} Rekening${pocketCount > 0 ? ` + ${pocketCount} Pocket` : ""}` : ""}</div>
              <button className="icon-btn" style={{ background: "rgba(255,255,255,.18)", border: "none", color: "#fff" }} onClick={() => setHideBalance((h) => !h)}>
                <Icon name={hideBalance ? "visibility_off" : "visibility"} />
              </button>
            </div>
            {accounts === null ? <Skeleton h={40} w={240} style={{ margin: "10px 0 22px", background: "rgba(255,255,255,.2)" }} /> : (
              <div className="hero-balance" style={{ margin: "8px 0 22px", position: "relative", zIndex: 2 }}>
                {totals.length === 0 ? "Rp 0" : totals.map(([c, m]) => mask(formatMoneyMinor(m, c))).join(" · ")}
              </div>
            )}
            <div className="cluster" style={{ position: "relative", zIndex: 2 }}>
              {(accounts ?? []).map((a) => (
                <div className="acct-mini" key={a.id}>
                  <div style={{ fontSize: 12.5, color: "rgba(255,255,255,.78)", display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{accountLabel(a)} · {a.accountNumber}</span>
                    {a.category === "POCKET" && <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: ".5px", background: "rgba(255,255,255,.2)", padding: "2px 6px", borderRadius: 100, flex: "none" }}>POCKET</span>}
                  </div>
                  <div style={{ fontSize: 19, fontWeight: 700, marginTop: 3 }} className="tnum">{mask(formatMoneyMinor(toMinorUnits(a.balance, currencyMeta(a.currency).fraction), a.currency))}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Debit card */}
          {cards === null ? <Skeleton h={200} style={{ borderRadius: 20 }} /> : card ? (
            <div style={{ background: "linear-gradient(120deg,#1b1f1d 0%,#0c3a24 100%)", borderRadius: 20, padding: "22px 24px", color: "#fff", position: "relative", overflow: "hidden", boxShadow: "0 16px 34px -14px rgba(12,58,36,.55)", minHeight: 200, display: "flex", flexDirection: "column" }}>
              <div style={{ position: "absolute", right: -40, top: -40, width: 160, height: 160, borderRadius: "50%", background: "radial-gradient(circle,#14a155,transparent 70%)", opacity: .5 }} />
              <div className="between" style={{ position: "relative", zIndex: 2 }}>
                <div><div style={{ fontSize: 12, color: "rgba(255,255,255,.6)" }}>Kartu {card.cardType === "DEBIT" ? "Debit" : "Kredit"}</div><div style={{ fontWeight: 700, fontSize: 15 }}>{card.productName}</div></div>
                <div style={{ fontWeight: 800, fontStyle: "italic", fontSize: 15 }}>{card.network}</div>
              </div>
              <div style={{ width: 44, height: 33, borderRadius: 7, background: "linear-gradient(135deg,#e9c15a,#b8862e)", margin: "22px 0 16px", position: "relative", zIndex: 2 }} />
              <div style={{ fontSize: 18, letterSpacing: 2, fontWeight: 600, position: "relative", zIndex: 2 }} className="tnum">{card.maskedNumber}</div>
              <div className="between" style={{ marginTop: 14, position: "relative", zIndex: 2 }}>
                <div><div style={{ fontSize: 10, color: "rgba(255,255,255,.55)" }}>PEMEGANG</div><div style={{ fontSize: 13, fontWeight: 600 }}>{card.holderName}</div></div>
                <div><div style={{ fontSize: 10, color: "rgba(255,255,255,.55)" }}>BERLAKU</div><div style={{ fontSize: 13, fontWeight: 600 }} className="tnum">{card.expiry}</div></div>
              </div>
            </div>
          ) : (
            <div className="card" style={{ display: "grid", placeItems: "center", minHeight: 200 }}>
              <EmptyState icon="credit_card" title="Belum ada kartu" desc="Kartu debit akan tampil di sini." />
            </div>
          )}
        </div>

        {/* Quick actions */}
        <Card style={{ padding: "18px 22px", display: "flex", gap: 10, flexWrap: "wrap" }}>
          {[
            { label: "Transfer", icon: "sync_alt", bg: "var(--primary-soft)", color: "var(--primary)", go: () => router.push("/transfer") },
            { label: "Mutasi", icon: "receipt_long", bg: "#eaf1fb", color: "#3a7bd5", go: () => router.push("/transactions") },
            { label: "Pocket Baru", icon: "savings", bg: "#fff4e6", color: "var(--amber)", go: () => { setPocketErr(null); setPocketName(""); setPocketOpen(true); } },
          ].map((q) => (
            <button key={q.label} className="quick" onClick={q.go} disabled={pocketSaving && q.label === "Pocket Baru"}>
              <span className="quick-ic" style={{ background: q.bg, color: q.color }}>{pocketSaving && q.label === "Pocket Baru" ? <Spinner /> : <Icon name={q.icon} size={25} />}</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: "#2a362f" }}>{q.label}</span>
            </button>
          ))}
        </Card>

        {/* Spending chart + recent tx */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.25fr", gap: 20, alignItems: "stretch" }} className="dash-cols">
          <Panel
            title="Arus Pengeluaran"
            desc={spending === null
              ? <Skeleton w={150} h={14} />
              : (<>Bulan ini <b style={{ color: "var(--ink)" }}>{compactIDR(thisMonth)}</b>{prevMonth > 0 && <> · {pct <= 0 ? "turun" : "naik"} {Math.abs(pct)}%</>}</>)}
            extra={<span className="badge badge-success">6 bulan</span>}
            bodyClassName="panel-body-flush"
          >
            {spending === null ? <Skeleton h={150} style={{ marginTop: "auto" }} /> : (
              <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height: 150, marginTop: "auto" }}>
                {chart.map((c, i) => {
                  const isLast = i === chart.length - 1;
                  return (
                    <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, height: "100%", justifyContent: "flex-end" }}>
                      <div title={compactIDR(c.val)} style={{ width: "100%", maxWidth: 34, borderRadius: "8px 8px 4px 4px", height: `${Math.max(4, (c.val / maxVal) * 100)}%`, background: isLast ? "var(--primary)" : "#cfe9d9", transition: "height .3s ease" }} />
                      <div className="faint" style={{ fontWeight: 600 }}>{c.label}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <Panel
            title="Transaksi Terakhir"
            desc={recent === null
              ? <Skeleton w={120} h={14} />
              : recent.length === 0 ? "Belum ada aktivitas"
              : `${recent.length} transaksi terbaru`}
            extra={<button className="btn btn-ghost btn-sm" onClick={() => router.push("/transactions")}>Lihat semua</button>}
          >
            {recent === null ? <div className="stack" style={{ marginTop: 10 }}><Skeleton h={44} /><Skeleton h={44} /><Skeleton h={44} /></div>
              : recent.length === 0 ? <EmptyState icon="receipt_long" title="Belum ada transaksi" desc="Riwayat akan muncul setelah transfer pertama." />
              : (
                <div className="stagger">
                  {recent.map((t) => {
                    const isIn = t.type === "TRANSFER_IN";
                    return (
                      <div className="txn" key={t.id}>
                        <span className={`txn-icon ${isIn ? "txn-in" : "txn-out"}`}><Icon name={isIn ? "south_west" : "north_east"} size={21} /></span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.description || (isIn ? "Transfer masuk" : "Transfer keluar")}</div>
                          <div className="faint tnum">{isIn ? "dari" : "ke"} {t.counterpartyAccount}</div>
                        </div>
                        <div className="txn-amt tnum" style={{ color: isIn ? "var(--primary)" : "var(--coral)" }}>{isIn ? "+" : "−"}{formatMoneyMinor(toMinorUnits(t.amount, 0), "IDR")}</div>
                      </div>
                    );
                  })}
                </div>
              )}
          </Panel>
        </div>

        {/* Buat pocket baru — rekening utama tetap satu; pocket = sub-rekening bernama. */}
        <Modal
          open={pocketOpen}
          onClose={closePocket}
          title="Buat Pocket Baru"
          width={420}
          footer={
            <>
              <button className="btn btn-outline btn-sm" onClick={closePocket} disabled={pocketSaving}>Batal</button>
              <button className="btn btn-sm" onClick={createPocket} disabled={pocketSaving || pocketName.trim().length < 2}>
                {pocketSaving ? <><Spinner /> Membuat</> : <><Icon name="add" size={18} /> Buat pocket</>}
              </button>
            </>
          }
        >
          <p className="muted" style={{ margin: "0 0 16px" }}>Pocket adalah sub-rekening untuk menabung tujuan tertentu (mis. liburan, darurat). Rekening utama Anda tetap satu.</p>
          <Field label="Nama pocket" error={pocketErr} hint="Maks. 60 karakter">
            <input
              className="input"
              value={pocketName}
              onChange={(e) => { setPocketName(e.target.value); setPocketErr(null); }}
              placeholder="mis. Liburan, Darurat"
              maxLength={60}
              autoFocus
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); createPocket(); } }}
            />
          </Field>
        </Modal>
      </div>
    </AppShell>
  );
}
