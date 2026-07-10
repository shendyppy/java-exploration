"use client";
import { useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import AppShell from "@/components/templates/app-shell";
import { Card, Icon, Skeleton } from "@/components/atoms";
import { EmptyState } from "@/components/molecules";
import { EChart } from "@/components/organisms";

type Account = { accountNumber: string; category?: string };
type SpendPoint = { label: string; total: string; month: number; year: number };
type Summary = { month: string; totalIn: string; totalOut: string };
type CatSpend = { category: string; label: string; total: string };

// Peta ikon/warna per kategori (FE concern). Fallback OTHERS.
const CAT_STYLE: Record<string, { icon: string; col: string; bg: string }> = {
  FOOD: { icon: "restaurant", col: "#ea580c", bg: "#fef0e3" },
  SHOPPING: { icon: "shopping_bag", col: "#7c5cf6", bg: "#f0edfc" },
  TRANSPORT: { icon: "directions_car", col: "#0fa8a0", bg: "#e6f5f3" },
  BILLS: { icon: "receipt_long", col: "#e8a33d", bg: "#fdf2e3" },
  ENTERTAINMENT: { icon: "movie", col: "#de3b2b", bg: "#fdecea" },
  TRANSFER: { icon: "swap_horiz", col: "#3b82f6", bg: "#eaf1fe" },
  SAVINGS: { icon: "savings", col: "#16a34a", bg: "#e9f6ec" },
  OTHERS: { icon: "more_horiz", col: "#8c7e70", bg: "#f3eadc" },
};
const catStyle = (k: string) => CAT_STYLE[k] ?? CAT_STYLE.OTHERS;

function rpShort(n: number): string {
  if (n >= 1e9) return `Rp ${(n / 1e9).toFixed(1).replace(".", ",")} M`;
  if (n >= 1e6) return `Rp ${(n / 1e6).toFixed(1).replace(".", ",")} jt`;
  if (n >= 1e3) return `Rp ${Math.round(n / 1e3)} rb`;
  return `Rp ${Math.round(n)}`;
}

export default function InsightsPage() {
  const [spending, setSpending] = useState<SpendPoint[] | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [cats, setCats] = useState<CatSpend[] | null>(null);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => {
        const primary =
          accs.find((a) => a.category !== "POCKET")?.accountNumber ?? accs[0]?.accountNumber;
        if (!primary) {
          setEmpty(true);
          setSpending([]);
          setCats([]);
          return;
        }
        const month = new Date().toISOString().slice(0, 7);
        api<SpendPoint[]>("GET", `/api/accounts/${primary}/spending?months=6`)
          .then(setSpending)
          .catch(() => setSpending([]));
        api<Summary>("GET", `/api/accounts/${primary}/summary?month=${month}`)
          .then(setSummary)
          .catch(() => setSummary(null));
        api<CatSpend[]>("GET", `/api/accounts/${primary}/spending-by-category?month=${month}`)
          .then(setCats)
          .catch(() => setCats([]));
      })
      .catch(() => {
        setEmpty(true);
        setSpending([]);
        setCats([]);
      });
  }, []);

  const chart = (spending ?? []).map((p) => ({ label: p.label, val: Number(p.total) }));
  const thisMonth = chart.length ? chart[chart.length - 1].val : 0;
  const prevMonth = chart.length > 1 ? chart[chart.length - 2].val : 0;
  const pct = prevMonth > 0 ? Math.round(((thisMonth - prevMonth) / prevMonth) * 100) : 0;
  const down = pct <= 0;

  const catData = (cats ?? []).map((c) => ({ ...c, val: Number(c.total) }));
  const catTotal = catData.reduce((a, c) => a + c.val, 0);
  const catMax = Math.max(1, ...catData.map((c) => c.val));

  const chartOption: EChartsOption = useMemo(
    () => ({
      grid: { left: 8, right: 12, top: 18, bottom: 4, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#291d11",
        borderWidth: 0,
        textStyle: { color: "#fff", fontFamily: "Plus Jakarta Sans" },
        formatter: (p: any) => {
          const x = Array.isArray(p) ? p[0] : p;
          return `<b>${x.axisValue}</b><br/>Pengeluaran: <b>Rp ${Number(x.value).toLocaleString("id-ID")}</b>`;
        },
      },
      xAxis: {
        type: "category",
        data: chart.map((c) => c.label),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: "#ede3d5" } },
        axisLabel: { color: "#a79880", fontFamily: "Plus Jakarta Sans" },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#f5eee3" } },
        axisLabel: {
          color: "#a79880",
          fontFamily: "Plus Jakarta Sans",
          formatter: (v: number) => rpShort(v),
        },
      },
      series: [
        {
          type: "bar",
          data: chart.map((c, i) => ({
            value: Math.round(c.val),
            itemStyle: {
              color: i === chart.length - 1 ? "#f97316" : "#f5ddbb",
              borderRadius: [8, 8, 4, 4],
            },
          })),
          barWidth: "46%",
        },
      ],
    }),
    [chart],
  );

  return (
    <AppShell active="insights" title="Insights" sub="Ke mana perginya uangmu">
      <div style={{ maxWidth: 980, margin: "0 auto" }} className="stack fade-up">
        {empty ? (
          <Card style={{ display: "grid", placeItems: "center", minHeight: 220 }}>
            <EmptyState
              icon="donut_small"
              title="Belum ada data"
              desc="Insights akan muncul setelah ada aktivitas transaksi."
            />
          </Card>
        ) : (
          <>
            <div
              style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}
              className="dash-cols"
            >
              <Card style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <span
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 15,
                    background: "#e9f6ec",
                    color: "#16a34a",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: "none",
                  }}
                >
                  <Icon name="south_west" size={26} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="faint" style={{ marginBottom: 4 }}>
                    Masuk bulan ini
                  </div>
                  {summary === null ? (
                    <Skeleton w={140} h={28} />
                  ) : (
                    <div
                      className="tnum"
                      style={{ fontSize: 24, fontWeight: 800, color: "#16a34a" }}
                    >
                      + {formatMoney(summary.totalIn, "IDR")}
                    </div>
                  )}
                </div>
              </Card>
              <Card style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <span
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 15,
                    background: "#fdecea",
                    color: "var(--coral)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: "none",
                  }}
                >
                  <Icon name="north_east" size={26} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="faint" style={{ marginBottom: 4 }}>
                    Keluar bulan ini
                  </div>
                  {summary === null ? (
                    <Skeleton w={140} h={28} />
                  ) : (
                    <div
                      className="tnum"
                      style={{ fontSize: 24, fontWeight: 800, color: "var(--ink)" }}
                    >
                      − {formatMoney(summary.totalOut, "IDR")}
                    </div>
                  )}
                </div>
              </Card>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 20,
                alignItems: "stretch",
              }}
              className="dash-cols"
            >
              {/* Pengeluaran per kategori (data asli) */}
              <Card style={{ display: "flex", flexDirection: "column" }}>
                <h3 style={{ fontSize: 15, marginBottom: 4 }}>Pengeluaran per kategori</h3>
                <p className="muted" style={{ margin: "0 0 18px" }}>
                  Bulan ini · total <b style={{ color: "var(--ink)" }}>{rpShort(catTotal)}</b>
                </p>
                {cats === null ? (
                  <div className="stack-sm">
                    {[0, 1, 2, 3].map((i) => (
                      <Skeleton key={i} h={38} />
                    ))}
                  </div>
                ) : catData.length === 0 ? (
                  <EmptyState
                    icon="pie_chart"
                    title="Belum ada pengeluaran"
                    desc="Kategori muncul setelah ada transaksi keluar bulan ini."
                  />
                ) : (
                  <div className="stack stagger" style={{ gap: 14 }}>
                    {catData.map((c) => {
                      const st = catStyle(c.category);
                      const share = catTotal ? Math.round((c.val / catTotal) * 100) : 0;
                      return (
                        <div key={c.category}>
                          <div className="between" style={{ marginBottom: 6 }}>
                            <div className="cluster" style={{ gap: 9 }}>
                              <span
                                style={{
                                  width: 30,
                                  height: 30,
                                  borderRadius: 9,
                                  background: st.bg,
                                  color: st.col,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                <Icon name={st.icon} size={17} />
                              </span>
                              <span style={{ fontSize: 13.5, fontWeight: 700 }}>{c.label}</span>
                            </div>
                            <div style={{ textAlign: "right" }}>
                              <span className="tnum" style={{ fontSize: 13.5, fontWeight: 800 }}>
                                {formatMoney(c.total, "IDR")}
                              </span>
                              <span className="faint" style={{ marginLeft: 7 }}>
                                {share}%
                              </span>
                            </div>
                          </div>
                          <div
                            style={{
                              height: 8,
                              background: "#f3eadc",
                              borderRadius: 100,
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                height: "100%",
                                borderRadius: 100,
                                background: st.col,
                                width: `${Math.max(3, Math.round((c.val / catMax) * 100))}%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Tren 6 bulan + insight */}
              <div className="stack" style={{ height: "100%" }}>
                <Card style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                  <div className="between" style={{ marginBottom: 2 }}>
                    <h3 style={{ fontSize: 15 }}>Tren pengeluaran 6 bulan</h3>
                    {spending !== null && prevMonth > 0 && (
                      <span className={`badge ${down ? "badge-success" : "badge-danger"}`}>
                        {down ? "turun" : "naik"} {Math.abs(pct)}%
                      </span>
                    )}
                  </div>
                  {spending === null ? (
                    <Skeleton h={240} />
                  ) : chart.length === 0 ? (
                    <EmptyState
                      icon="bar_chart"
                      title="Belum ada pengeluaran"
                      desc="Grafik muncul setelah transaksi keluar."
                    />
                  ) : (
                    <EChart option={chartOption} style={{ height: 240 }} />
                  )}
                </Card>
                {spending !== null && prevMonth > 0 && (
                  <div className="hero" style={{ padding: "20px 22px" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 9,
                        fontSize: 12.5,
                        fontWeight: 700,
                        marginBottom: 8,
                      }}
                    >
                      <Icon name="lightbulb" size={19} /> INSIGHT BULAN INI
                    </div>
                    <div style={{ fontSize: 15.5, fontWeight: 800, lineHeight: 1.4 }}>
                      {down
                        ? `Mantap! Pengeluaranmu ${Math.abs(pct)}% lebih hemat dari bulan lalu.`
                        : `Pengeluaranmu naik ${pct}% dari bulan lalu — cek pos yang membengkak.`}
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color: "rgba(255,255,255,.85)",
                        lineHeight: 1.5,
                        marginTop: 8,
                      }}
                    >
                      Selisih {rpShort(Math.abs(thisMonth - prevMonth))}. Sisihkan ke Pocket biar
                      target nabung lebih cepat.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
