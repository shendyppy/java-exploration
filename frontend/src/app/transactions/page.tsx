"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { currencyMeta, formatMoneyMinor, toMinorUnits } from "@/lib/money";
import { accountLabel } from "@/lib/account";
import AppShell from "@/components/templates/app-shell";
import { Icon, Skeleton, Spinner } from "@/components/atoms";
import { Alert, EmptyState, Field, LabeledSelect } from "@/components/molecules";
import { Modal } from "@/components/organisms";

type Account = {
  id: number;
  accountNumber: string;
  accountType: string;
  currency: string;
  balance: string;
  name?: string | null;
  category?: "MAIN" | "POCKET";
};
// Field lengkap sesuai TransactionResponse BE (referenceId/status/balanceAfter dipakai Modal detail).
type Txn = {
  id: number;
  type: string;
  status: string;
  amount: string;
  balanceAfter: string | null;
  counterpartyAccount: string;
  referenceId: string;
  description: string | null;
  createdAt: string;
};
type Page<T> = { content: T[]; totalElements: number; last: boolean; number: number };
type Summary = { month: string; totalIn: string; totalOut: string };
type Filter = "ALL" | "IN" | "OUT";

const PAGE_SIZE = 5;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "ALL", label: "Semua" },
  { key: "IN", label: "Masuk" },
  { key: "OUT", label: "Keluar" },
];

// Label grup tanggal: Hari ini / Kemarin / "3 Jul 2026".
function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / 86400000);
  if (diff === 0) return "Hari ini";
  if (diff === 1) return "Kemarin";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function monthLabel(m: string): string {
  const [y, mm] = m.split("-").map(Number);
  return new Date(y, mm - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

// Daftar 12 bulan terakhir (termasuk berjalan) utk opsi filter bulan. Value "YYYY-MM".
function recentMonths(count: number): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    out.push({ value, label: d.toLocaleDateString("id-ID", { month: "long", year: "numeric" }) });
  }
  return out;
}

// Konversi "YYYY-MM" → rentang inklusif "YYYY-MM-DD".."YYYY-MM-DD" sesuai kontrak BE
// (from inklusif awal hari, to diubah BE jadi batas atas eksklusif awal hari berikutnya).
function monthRange(month: string): { from: string; to: string } | null {
  if (!month) return null;
  const [y, m] = month.split("-").map(Number);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0); // hari terakhir bulan ke-m
  const f = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { from: f(start), to: f(end) };
}

// Status ledger → label Indonesia.
function statusLabel(s: string): string {
  switch (s) {
    case "SUCCESS":
      return "Berhasil";
    case "PENDING":
      return "Diproses";
    case "FAILED":
      return "Gagal";
    default:
      return s;
  }
}

function TransactionsInner() {
  const params = useSearchParams();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [account, setAccount] = useState(params.get("account") || "");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [month, setMonth] = useState<string>(""); // "" = semua bulan, atau "YYYY-MM"
  const [selected, setSelected] = useState<Txn | null>(null); // baris yang dibuka (Modal detail)
  const [items, setItems] = useState<Txn[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false); // ganti filter/bulan/rekening → overlay halus
  const [summary, setSummary] = useState<Summary | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const didInit = useRef(false); // true setelah fetch pertama selesai

  useEffect(() => {
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => {
        setAccounts(accs);
        if (!account && accs[0]) setAccount(accs[0].accountNumber);
      })
      .catch((e) => setErr(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchPage = useCallback(
    async (
      acct: string,
      f: Filter,
      pageNo: number,
      replace: boolean,
      range: { from: string; to: string } | null,
    ) => {
      const qp = new URLSearchParams({ page: String(pageNo), size: String(PAGE_SIZE) });
      if (f !== "ALL") qp.set("type", f);
      if (range) {
        qp.set("from", range.from);
        qp.set("to", range.to);
      }
      const p = await api<Page<Txn>>("GET", `/api/accounts/${acct}/transactions?${qp}`);
      setItems((prev) => (replace ? p.content : [...prev, ...p.content]));
      setHasMore(!p.last);
      setTotal(p.totalElements);
      setPage(pageNo);
    },
    [],
  );

  // Muat ulang saat rekening / filter / bulan berubah. Hero summary ikut bulan terpilih
  // supaya In/Out konsisten dgn daftar transaksi yang sedang ditampilkan.
  // Fetch pertama → skeleton penuh; perubahan setelah itu → overlay halus (refreshing)
  // supaya daftar lama tetap terlihat & transisi tidak "kaku".
  useEffect(() => {
    if (!account) return;
    const firstLoad = !didInit.current;
    setErr(null);
    if (firstLoad) setInitialLoading(true);
    else setRefreshing(true);
    const start = Date.now();
    let cancelled = false;
    let minTimer: ReturnType<typeof setTimeout> | undefined;
    const range = monthRange(month);
    const monthQ = month ? `?month=${month}` : "";
    api<Summary>("GET", `/api/accounts/${account}/summary${monthQ}`)
      .then(setSummary)
      .catch(() => setSummary(null));
    fetchPage(account, filter, 0, true, range)
      .catch((e) => setErr(e.message))
      .finally(() => {
        // Hold minimum ~280ms: pada data kecil, fetch cuma ~50ms — tanpa ini overlay
        // loading sekedar kedip & perubahan filter terasa "kasar"/lompat. Hold singkat
        // membuat transisi terasa. cancelled-guard mencegah update stale bila user
        // mengganti filter lagi sebelum timer selesai (cleanup effect klar timer).
        const wait = Math.max(0, 280 - (Date.now() - start));
        minTimer = setTimeout(() => {
          if (cancelled) return;
          if (firstLoad) {
            setInitialLoading(false);
            didInit.current = true;
          }
          setRefreshing(false);
        }, wait);
      });
    return () => {
      cancelled = true;
      if (minTimer) clearTimeout(minTimer);
    };
  }, [account, filter, month, fetchPage]);

  async function loadMore() {
    setLoading(true);
    setErr(null);
    try {
      await fetchPage(account, filter, page + 1, false, monthRange(month));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  const acct = useMemo(
    () => accounts.find((a) => a.accountNumber === account),
    [accounts, account],
  );
  const currency = acct?.currency ?? "IDR";
  const fraction = currencyMeta(currency).fraction;

  const options = accounts.map((a) => ({
    value: a.accountNumber,
    label: `${accountLabel(a)} · ${a.accountNumber}`,
    sub: `Saldo ${formatMoneyMinor(toMinorUnits(a.balance, currencyMeta(a.currency).fraction), a.currency)}`,
  }));

  const monthOptions = useMemo(
    () => [
      { value: "", label: "Semua bulan" },
      ...recentMonths(12).map((m) => ({ value: m.value, label: m.label })),
    ],
    [],
  );

  // Kelompokkan item (sudah urut terbaru) per hari.
  const groups = useMemo(() => {
    const out: { label: string; items: Txn[] }[] = [];
    for (const t of items) {
      const label = dayLabel(t.createdAt);
      const last = out[out.length - 1];
      if (last && last.label === label) last.items.push(t);
      else out.push({ label, items: [t] });
    }
    return out;
  }, [items]);

  return (
    <AppShell active="transactions" title="Mutasi" sub="Riwayat transaksi rekening Anda">
      <div style={{ maxWidth: 900, margin: "0 auto" }} className="stack fade-up">
        {/* Hero: rekening + ringkasan Masuk/Keluar bulan ini */}
        <div className="hero" style={{ padding: "22px 26px" }}>
          <div className="between" style={{ flexWrap: "wrap", gap: 16 }}>
            <div>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,.8)" }}>
                {acct ? `${accountLabel(acct)} · ${acct.accountNumber}` : "Memuat…"}
              </div>
              <div
                style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-.8px" }}
                className="tnum"
              >
                {acct ? formatMoneyMinor(toMinorUnits(acct.balance, fraction), currency) : "—"}
              </div>
            </div>
            <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,.75)" }}>
                  Masuk{summary ? ` · ${monthLabel(summary.month).split(" ")[0]}` : ""}
                </div>
                <div style={{ fontSize: 18, fontWeight: 700 }} className="tnum">
                  +{" "}
                  {summary
                    ? formatMoneyMinor(toMinorUnits(summary.totalIn, fraction), currency)
                    : "—"}
                </div>
              </div>
              <div
                style={{ width: 1, alignSelf: "stretch", background: "rgba(255,255,255,.25)" }}
              />
              <div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,.75)" }}>Keluar</div>
                <div style={{ fontSize: 18, fontWeight: 700 }} className="tnum">
                  −{" "}
                  {summary
                    ? formatMoneyMinor(toMinorUnits(summary.totalOut, fraction), currency)
                    : "—"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Controls: Jenis, Bulan, Rekening — SEMUA satu baris (.filter-row grid),
            satu pendekatan (berlabel), sejajar bawah. */}
        <div className="filter-row">
          <Field label="Jenis">
            <div className="seg-group">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  className={`chip-seg ${filter === f.key ? "chip-seg-active" : ""}`}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </Field>
          <LabeledSelect
            label="Bulan"
            value={month}
            options={monthOptions}
            onChange={setMonth}
            placeholder="Pilih bulan"
          />
          <LabeledSelect
            label="Rekening"
            value={account}
            options={options}
            onChange={(v) => setAccount(v)}
            placeholder="Pilih rekening"
          />
        </div>

        {err && <Alert>{err}</Alert>}

        <div className="card" style={{ padding: 0, overflow: "hidden", position: "relative" }}>
          {initialLoading ? (
            <div className="stack" style={{ padding: 22 }}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} h={44} />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div style={{ padding: 22 }}>
              <EmptyState
                icon="receipt_long"
                title="Belum ada transaksi"
                desc="Coba ubah filter atau lakukan transfer dulu."
              />
            </div>
          ) : (
            <div key={`list-${account}-${filter}-${month}`} className="fade-up">
              {groups.map((g) => (
                <div key={g.label}>
                  <div
                    style={{
                      padding: "12px 22px",
                      background: "var(--surface-softer)",
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: "var(--muted)",
                      borderBottom: "1px solid var(--line)",
                      letterSpacing: ".3px",
                    }}
                  >
                    {g.label}
                  </div>
                  <div style={{ padding: "0 22px" }}>
                    {g.items.map((t) => {
                      const isIn = t.type === "TRANSFER_IN";
                      return (
                        <div
                          className="txn txn-clickable"
                          key={t.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelected(t)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelected(t);
                            }
                          }}
                        >
                          <span className={`txn-icon ${isIn ? "txn-in" : "txn-out"}`}>
                            <Icon name={isIn ? "south_west" : "north_east"} size={22} />
                          </span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 14.5, fontWeight: 600 }}>
                              {t.description || (isIn ? "Transfer masuk" : "Transfer keluar")}
                            </div>
                            <div
                              className="faint tnum"
                              style={{
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {isIn ? "dari" : "ke"} {t.counterpartyAccount}
                            </div>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <div
                              className="txn-amt tnum"
                              style={{ color: isIn ? "var(--success)" : "var(--coral)" }}
                            >
                              {isIn ? "+" : "−"}
                              {formatMoneyMinor(toMinorUnits(t.amount, fraction), currency)}
                            </div>
                            <div className="faint">
                              {new Date(t.createdAt).toLocaleTimeString("id-ID", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          </div>
                          <Icon name="chevron_right" size={18} color="var(--faint)" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div style={{ padding: 16, textAlign: "center", borderTop: "1px solid var(--line)" }}>
                {hasMore ? (
                  <button className="btn btn-ghost btn-sm" onClick={loadMore} disabled={loading}>
                    {loading ? (
                      <>
                        <Spinner /> Memuat…
                      </>
                    ) : (
                      "Muat lebih banyak"
                    )}
                  </button>
                ) : (
                  <span className="faint">Semua {total} transaksi ditampilkan</span>
                )}
              </div>
            </div>
          )}
          {refreshing && !initialLoading && (
            <div className="list-loading">
              <Spinner size={22} />
            </div>
          )}
        </div>

        {/* Detail transaksi — gaya receipt (srow) seperti struk transfer Step 3. */}
        <Modal
          open={selected !== null}
          onClose={() => setSelected(null)}
          title="Detail Transaksi"
          width={440}
          footer={
            <button className="btn btn-outline btn-sm" onClick={() => setSelected(null)}>
              Tutup
            </button>
          }
        >
          {selected &&
            (() => {
              const isIn = selected.type === "TRANSFER_IN";
              const amt = formatMoneyMinor(toMinorUnits(selected.amount, fraction), currency);
              return (
                <div>
                  <div style={{ textAlign: "center", padding: "6px 0 18px" }}>
                    <span
                      className={`txn-icon ${isIn ? "txn-in" : "txn-out"}`}
                      style={{ width: 54, height: 54, borderRadius: 16, margin: "0 auto 12px" }}
                    >
                      <Icon name={isIn ? "south_west" : "north_east"} size={26} />
                    </span>
                    <div className="faint">{isIn ? "Transfer masuk" : "Transfer keluar"}</div>
                    <div
                      className="tnum"
                      style={{
                        fontSize: 26,
                        fontWeight: 800,
                        color: isIn ? "var(--success)" : "var(--coral)",
                        marginTop: 4,
                      }}
                    >
                      {isIn ? "+" : "−"}
                      {amt}
                    </div>
                  </div>
                  <div className="card-inset">
                    <div className="srow">
                      <span className="k">Jenis</span>
                      <span className="v">{isIn ? "Transfer masuk" : "Transfer keluar"}</span>
                    </div>
                    <div className="srow">
                      <span className="k">No. Referensi</span>
                      <span className="v tnum">{selected.referenceId || "—"}</span>
                    </div>
                    <div className="srow">
                      <span className="k">Rekening lawan</span>
                      <span className="v tnum">{selected.counterpartyAccount || "—"}</span>
                    </div>
                    <div className="srow">
                      <span className="k">Nominal</span>
                      <span className="v tnum">
                        {isIn ? "+" : "−"}
                        {amt}
                      </span>
                    </div>
                    <div className="srow">
                      <span className="k">Saldo setelahnya</span>
                      <span className="v tnum">
                        {selected.balanceAfter
                          ? formatMoneyMinor(
                              toMinorUnits(selected.balanceAfter, fraction),
                              currency,
                            )
                          : "—"}
                      </span>
                    </div>
                    <div className="srow">
                      <span className="k">Waktu</span>
                      <span className="v">
                        {new Date(selected.createdAt).toLocaleString("id-ID", {
                          dateStyle: "long",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>
                    <div className="srow">
                      <span className="k">Status</span>
                      <span
                        className={`badge ${selected.status === "SUCCESS" ? "badge-success" : selected.status === "FAILED" ? "badge-danger" : ""}`}
                      >
                        {statusLabel(selected.status)}
                      </span>
                    </div>
                    <div className="srow">
                      <span className="k">Berita</span>
                      <span className="v" style={{ maxWidth: 240, textAlign: "right" }}>
                        {selected.description || "—"}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}
        </Modal>
      </div>
    </AppShell>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
          <span className="muted">Memuat…</span>
        </div>
      }
    >
      <TransactionsInner />
    </Suspense>
  );
}
