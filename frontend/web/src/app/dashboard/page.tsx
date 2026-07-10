"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { accountLabel } from "@/lib/account";
import { pickPocketIcon } from "@/lib/pocket-icon";
import { currencyMeta, formatMoneyMinor, toMinorUnits } from "@/lib/money";
import AppShell from "@/components/templates/app-shell";
import { Card, Icon, Skeleton } from "@/components/atoms";
import { Alert, EmptyState, Panel } from "@/components/molecules";

type Account = {
  id: number;
  accountNumber: string;
  accountType: string;
  status: string;
  balance: string;
  currency: string;
  name?: string | null;
  category?: "MAIN" | "POCKET";
  targetAmount?: string | null;
};
type CardT = {
  id: number;
  maskedNumber: string;
  network: string;
  cardType: string;
  productName: string;
  holderName: string;
  expiry: string;
  status: string;
};
type Txn = {
  id: number;
  type: string;
  amount: string;
  counterpartyAccount: string;
  description: string | null;
  createdAt: string;
};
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

  function load() {
    api<CardT[]>("GET", "/api/cards/me")
      .then(setCards)
      .catch(() => setCards([]));
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => {
        setAccounts(accs);
        const primary = accs[0]?.accountNumber;
        if (primary) {
          api<Page<Txn>>("GET", `/api/accounts/${primary}/transactions?page=0&size=3`)
            .then((p) => setRecent(p.content))
            .catch(() => setRecent([]));
          api<SpendPoint[]>("GET", `/api/accounts/${primary}/spending?months=6`)
            .then(setSpending)
            .catch(() => setSpending([]));
        } else {
          setRecent([]);
          setSpending([]);
        }
      })
      .catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  const totals = useMemo(() => {
    const map = new Map<string, bigint>();
    (accounts ?? []).forEach((a) => {
      const f = currencyMeta(a.currency).fraction;
      map.set(a.currency, (map.get(a.currency) ?? 0n) + toMinorUnits(a.balance, f));
    });
    return [...map.entries()];
  }, [accounts]);

  const mask = (s: string) => (hideBalance ? "•••••••" : s);
  const card = cards?.[0] ?? null;
  // Rekening utama ditampilkan satu-per-satu di hero, tapi semua pocket
  // digabung jadi SATU chip (detailnya sudah ada di panel "Pocket Kamu").
  // Alasan: kalau pocket banyak, loop per-pocket di hero jadi berantakan.
  const mains = (accounts ?? []).filter((a) => a.category !== "POCKET");
  const mainCount = mains.length;
  const pockets = (accounts ?? []).filter((a) => a.category === "POCKET");
  const pocketCount = pockets.length;
  const pocketTotalMinor = pockets.reduce<bigint>(
    (acc, p) => acc + toMinorUnits(p.balance, currencyMeta(p.currency).fraction),
    0n,
  );

  // Grafik: nilai numerik + % perubahan bulan ini vs bulan lalu.
  const chart = (spending ?? []).map((p) => ({
    label: p.label,
    val: Number(p.total),
  }));
  const maxVal = Math.max(1, ...chart.map((c) => c.val));
  const thisMonth = chart.length ? chart[chart.length - 1].val : 0;
  const prevMonth = chart.length > 1 ? chart[chart.length - 2].val : 0;
  const pct = prevMonth > 0 ? Math.round(((thisMonth - prevMonth) / prevMonth) * 100) : 0;

  return (
    <AppShell active="dashboard" title="Dashboard" sub="Ringkasan keuangan Anda hari ini">
      <div style={{ maxWidth: 1180, margin: "0 auto" }} className="stack fade-up">
        {err && <Alert>{err}</Alert>}

        {/* Balance hero + debit card */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.55fr 1fr",
            gap: 20,
            alignItems: "stretch",
          }}
          className="dash-cols"
        >
          <div className="hero">
            <div className="hero-blob" style={{ right: -60, top: -60, width: 220, height: 220 }} />
            <div
              className="hero-blob"
              style={{
                right: 60,
                bottom: -90,
                width: 180,
                height: 180,
                background: "rgba(255,255,255,.05)",
              }}
            />
            <div className="between" style={{ position: "relative", zIndex: 2 }}>
              <div style={{ fontSize: 14, color: "rgba(255,255,255,.82)" }}>
                Total Saldo
                {accounts
                  ? ` · ${mainCount} Rekening${pocketCount > 0 ? ` + ${pocketCount} Pocket` : ""}`
                  : ""}
              </div>
              <button
                className="icon-btn"
                style={{
                  background: "rgba(255,255,255,.18)",
                  border: "none",
                  color: "#fff",
                }}
                onClick={() => setHideBalance((h) => !h)}
              >
                <Icon name={hideBalance ? "visibility_off" : "visibility"} />
              </button>
            </div>
            {accounts === null ? (
              <Skeleton
                h={40}
                w={240}
                style={{
                  margin: "10px 0 22px",
                  background: "rgba(255,255,255,.2)",
                }}
              />
            ) : (
              <div
                className="hero-balance"
                style={{
                  margin: "8px 0 22px",
                  position: "relative",
                  zIndex: 2,
                }}
              >
                {totals.length === 0
                  ? "Rp 0"
                  : totals.map(([c, m]) => mask(formatMoneyMinor(m, c))).join(" · ")}
              </div>
            )}
            <div className="cluster" style={{ position: "relative", zIndex: 2 }}>
              {mains.map((a) => (
                <div className="acct-mini" key={a.id}>
                  <div
                    style={{
                      fontSize: 12.5,
                      color: "rgba(255,255,255,.78)",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <span
                      style={{
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {accountLabel(a)} · {a.accountNumber}
                    </span>
                  </div>
                  <div style={{ fontSize: 19, fontWeight: 700, marginTop: 3 }} className="tnum">
                    {mask(
                      formatMoneyMinor(
                        toMinorUnits(a.balance, currencyMeta(a.currency).fraction),
                        a.currency,
                      ),
                    )}
                  </div>
                </div>
              ))}
              {pocketCount > 0 && (
                <button
                  className="acct-mini"
                  key="pockets"
                  onClick={() => router.push("/pocket")}
                  title={`Total ${pocketCount} pocket`}
                  style={{
                    cursor: "pointer",
                    textAlign: "left",
                    font: "inherit",
                    color: "#fff",
                  }}
                >
                  <div
                    style={{
                      fontSize: 12.5,
                      color: "rgba(255,255,255,.78)",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <span
                      style={{
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      Pocket · gabungan {pocketCount}
                    </span>
                    <span
                      style={{
                        fontSize: 9.5,
                        fontWeight: 800,
                        letterSpacing: ".5px",
                        background: "rgba(255,255,255,.2)",
                        padding: "2px 6px",
                        borderRadius: 100,
                        flex: "none",
                      }}
                    >
                      POCKET
                    </span>
                  </div>
                  <div style={{ fontSize: 19, fontWeight: 700, marginTop: 3 }} className="tnum">
                    {mask(formatMoneyMinor(pocketTotalMinor, "IDR"))}
                  </div>
                </button>
              )}
            </div>
          </div>

          {/* Debit card */}
          {cards === null ? (
            <Skeleton h={200} style={{ borderRadius: 20 }} />
          ) : card ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div
                style={{
                  background: "linear-gradient(120deg,#2a1b10 0%,#7c2d12 100%)",
                  borderRadius: 20,
                  padding: "22px 24px",
                  color: "#fff",
                  position: "relative",
                  overflow: "hidden",
                  boxShadow: "0 16px 34px -14px rgba(124,45,18,.55)",
                  minHeight: 200,
                  display: "flex",
                  flexDirection: "column",
                  flex: 1,
                  filter: card.status === "BLOCKED" ? "saturate(.4)" : undefined,
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    right: -40,
                    top: -40,
                    width: 160,
                    height: 160,
                    borderRadius: "50%",
                    background: "radial-gradient(circle,#f97316,transparent 70%)",
                    opacity: 0.45,
                  }}
                />
                <div className="between" style={{ position: "relative", zIndex: 2 }}>
                  <div>
                    <div style={{ fontSize: 12, color: "rgba(255,255,255,.6)" }}>
                      Kartu {card.cardType === "DEBIT" ? "Debit" : "Kredit"}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{card.productName}</div>
                  </div>
                  <div
                    style={{
                      fontWeight: 800,
                      fontStyle: "italic",
                      fontSize: 15,
                    }}
                  >
                    {card.network}
                  </div>
                </div>
                <div
                  style={{
                    width: 44,
                    height: 33,
                    borderRadius: 7,
                    background: "linear-gradient(135deg,#e9c15a,#b8862e)",
                    margin: "22px 0 16px",
                    position: "relative",
                    zIndex: 2,
                  }}
                />
                <div
                  style={{
                    fontSize: 18,
                    letterSpacing: 2,
                    fontWeight: 600,
                    position: "relative",
                    zIndex: 2,
                  }}
                  className="tnum"
                >
                  {card.maskedNumber}
                </div>
                <div className="between" style={{ marginTop: 32, position: "relative", zIndex: 2 }}>
                  <div>
                    <div style={{ fontSize: 10, color: "rgba(255,255,255,.55)" }}>PEMEGANG</div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{card.holderName}</div>
                  </div>
                  <button
                    className="btn btn-outline btn-sm"
                    style={{ justifyContent: "center" }}
                    onClick={() => router.push("/kartu")}
                  >
                    <Icon name="credit_card" size={18} /> Kelola kartu
                  </button>
                </div>
                {card.status === "BLOCKED" && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "rgba(18,16,13,.55)",
                      backdropFilter: "blur(3px)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexDirection: "column",
                      gap: 6,
                      zIndex: 3,
                      borderRadius: 20,
                    }}
                  >
                    <Icon name="ac_unit" size={32} color="#fff" />
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: 13,
                        letterSpacing: 1.5,
                      }}
                    >
                      KARTU DIBEKUKAN
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="card" style={{ display: "grid", placeItems: "center", minHeight: 200 }}>
              <EmptyState
                icon="credit_card"
                title="Belum ada kartu"
                desc="Kartu debit akan tampil di sini."
              />
            </div>
          )}
        </div>

        {/* Quick actions */}
        <Card
          style={{
            padding: "16px 20px",
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          {[
            {
              label: "Transfer",
              icon: "swap_horiz",
              bg: "var(--primary-soft)",
              color: "var(--primary-hover)",
              href: "/transfer",
            },
            {
              label: "Scan QRIS",
              icon: "qr_code_scanner",
              bg: "#f0edfc",
              color: "#7c5cf6",
              href: "/qris",
            },
            {
              label: "Pocket",
              icon: "savings",
              bg: "#e6f5f3",
              color: "#0fa8a0",
              href: "/pocket",
            },
            {
              label: "Tagihan",
              icon: "receipt_long",
              bg: "#fdf2e3",
              color: "var(--amber)",
              href: "/tagihan",
            },
            {
              label: "Split Bill",
              icon: "group",
              bg: "#eaf1fe",
              color: "#3b82f6",
              href: "/split",
            },
            {
              label: "Deposito",
              icon: "trending_up",
              bg: "#e9f6ec",
              color: "#16a34a",
              href: "/deposito",
            },
          ].map((q) => (
            <button key={q.label} className="quick" onClick={() => router.push(q.href)}>
              <span className="quick-ic" style={{ background: q.bg, color: q.color }}>
                <Icon name={q.icon} size={25} />
              </span>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--muted-2)",
                }}
              >
                {q.label}
              </span>
            </button>
          ))}
        </Card>

        {/* Pocket kamu */}
        {accounts !== null && pocketCount > 0 && (
          <Panel
            title="Pocket Kamu"
            desc={
              <>
                Total tersimpan{" "}
                <b style={{ color: "var(--ink)" }}>{formatMoneyMinor(pocketTotalMinor, "IDR")}</b>{" "}
                di {pocketCount} pocket
              </>
            }
            extra={
              <button className="btn btn-ghost btn-sm" onClick={() => router.push("/pocket")}>
                Kelola pocket
              </button>
            }
          >
            <div
              className="stagger"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))",
                gap: 12,
                marginTop: 6,
              }}
            >
              {pockets.map((p) => {
                const bal = Number(p.balance);
                const tgt = p.targetAmount ? Number(p.targetAmount) : 0;
                const pct = tgt > 0 ? Math.min(100, Math.round((bal / tgt) * 100)) : 0;
                return (
                  <button
                    key={p.id}
                    onClick={() => router.push("/pocket")}
                    style={{
                      textAlign: "left",
                      cursor: "pointer",
                      border: "1px solid var(--border)",
                      borderRadius: 15,
                      padding: "14px 16px",
                      background: "var(--surface)",
                    }}
                  >
                    <div className="cluster" style={{ gap: 10, marginBottom: 10 }}>
                      <span
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 12,
                          background: "var(--primary-soft)",
                          color: "var(--primary)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flex: "none",
                        }}
                      >
                        <Icon name={pickPocketIcon(p.name)} size={20} />
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 13.5,
                            fontWeight: 700,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {accountLabel(p)}
                        </div>
                        <div className="faint">Di pocket ini</div>
                      </div>
                    </div>
                    <div
                      className="tnum"
                      style={{
                        fontSize: 18,
                        fontWeight: 800,
                        letterSpacing: "-.4px",
                      }}
                    >
                      {mask(
                        formatMoneyMinor(
                          toMinorUnits(p.balance, currencyMeta(p.currency).fraction),
                          p.currency,
                        ),
                      )}
                    </div>
                    {tgt > 0 && (
                      <>
                        <div className="faint" style={{ margin: "6px 0 6px" }}>
                          {pct}% dari target {compactIDR(tgt)}
                        </div>
                        <div
                          style={{
                            height: 7,
                            background: "#f3eadc",
                            borderRadius: 100,
                            overflow: "hidden",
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
                  </button>
                );
              })}
            </div>
          </Panel>
        )}

        {/* Spending chart + recent tx */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1.25fr",
            gap: 20,
            alignItems: "stretch",
          }}
          className="dash-cols"
        >
          <Panel
            title="Arus Pengeluaran"
            desc={
              spending === null ? (
                <Skeleton w={150} h={14} />
              ) : (
                <>
                  Bulan ini <b style={{ color: "var(--ink)" }}>{compactIDR(thisMonth)}</b>
                  {prevMonth > 0 && (
                    <>
                      {" "}
                      · {pct <= 0 ? "turun" : "naik"} {Math.abs(pct)}%
                    </>
                  )}
                </>
              )
            }
            extra={<span className="badge badge-success">6 bulan</span>}
            bodyClassName="panel-body-flush"
          >
            {spending === null ? (
              <Skeleton h={150} style={{ marginTop: "auto" }} />
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: 14,
                  height: 150,
                  marginTop: "auto",
                }}
              >
                {chart.map((c, i) => {
                  const isLast = i === chart.length - 1;
                  return (
                    <div
                      key={i}
                      style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 8,
                        height: "100%",
                        justifyContent: "flex-end",
                      }}
                    >
                      <div
                        title={compactIDR(c.val)}
                        style={{
                          width: "100%",
                          maxWidth: 34,
                          borderRadius: "8px 8px 4px 4px",
                          height: `${Math.max(4, (c.val / maxVal) * 100)}%`,
                          background: isLast ? "var(--primary)" : "#f3eadc",
                          transition: "height .3s ease",
                        }}
                      />
                      <div className="faint" style={{ fontWeight: 600 }}>
                        {c.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <Panel
            title="Transaksi Terakhir"
            desc={
              recent === null ? (
                <Skeleton w={120} h={14} />
              ) : recent.length === 0 ? (
                "Belum ada aktivitas"
              ) : (
                `${recent.length} transaksi terbaru`
              )
            }
            extra={
              <button className="btn btn-ghost btn-sm" onClick={() => router.push("/transactions")}>
                Lihat semua
              </button>
            }
          >
            {recent === null ? (
              <div className="stack" style={{ marginTop: 10 }}>
                <Skeleton h={44} />
                <Skeleton h={44} />
                <Skeleton h={44} />
              </div>
            ) : recent.length === 0 ? (
              <EmptyState
                icon="receipt_long"
                title="Belum ada transaksi"
                desc="Riwayat akan muncul setelah transfer pertama."
              />
            ) : (
              <div className="stagger">
                {recent.map((t) => {
                  const isIn = t.type === "TRANSFER_IN";
                  return (
                    <div className="txn" key={t.id}>
                      <span className={`txn-icon ${isIn ? "txn-in" : "txn-out"}`}>
                        <Icon name={isIn ? "south_west" : "north_east"} size={21} />
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {t.description || (isIn ? "Transfer masuk" : "Transfer keluar")}
                        </div>
                        <div className="faint tnum">
                          {isIn ? "dari" : "ke"} {t.counterpartyAccount}
                        </div>
                      </div>
                      <div
                        className="txn-amt tnum"
                        style={{
                          color: isIn ? "var(--success)" : "var(--coral)",
                        }}
                      >
                        {isIn ? "+" : "−"}
                        {formatMoneyMinor(toMinorUnits(t.amount, 0), "IDR")}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </AppShell>
  );
}
