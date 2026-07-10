"use client";
import { useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { api } from "@/lib/api";
import { formatMinor, formatMoney } from "@/lib/money";
import AppShell from "@/components/templates/app-shell";
import { Card, Icon, Spinner } from "@/components/atoms";
import { Alert, EmptyState } from "@/components/molecules";
import { EChart } from "@/components/organisms";

type Deposit = {
  id: number;
  principal: string;
  tenorMonths: number;
  ratePercent: string;
  interest: string;
  totalPayout: string;
  maturityAt: string;
  status: string;
};

function rp(n: number): string {
  return "Rp " + formatMinor(BigInt(Math.round(n)), 0);
}
function rpShort(n: number): string {
  if (n >= 1e9) return `Rp ${(n / 1e9).toFixed(1).replace(".", ",")} M`;
  if (n >= 1e6) return `Rp ${(n / 1e6).toFixed(0)} jt`;
  if (n >= 1e3) return `Rp ${Math.round(n / 1e3)} rb`;
  return `Rp ${Math.round(n)}`;
}

export default function DepositoPage() {
  const [rates, setRates] = useState<Record<string, string> | null>(null);
  const [amt, setAmt] = useState("10000000");
  const [tenor, setTenor] = useState(6);
  const [deposits, setDeposits] = useState<Deposit[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "error" | "info"; text: string } | null>(null);

  function loadDeposits() {
    api<Deposit[]>("GET", "/api/deposits/me")
      .then(setDeposits)
      .catch(() => setDeposits([]));
  }
  useEffect(() => {
    api<Record<string, string>>("GET", "/api/deposits/rates")
      .then((r) => {
        setRates(r);
        if (!r[String(tenor)]) setTenor(Number(Object.keys(r)[0]));
      })
      .catch(() => setRates({ "3": "4.00", "6": "4.50", "12": "5.25" }));
    loadDeposits();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tenors = rates
    ? Object.keys(rates)
        .map(Number)
        .sort((a, b) => a - b)
    : [3, 6, 12];
  const principal = parseInt(amt || "0", 10) || 0;
  const rate = rates ? Number(rates[String(tenor)]) : 0;
  const interest = ((principal * rate) / 100) * (tenor / 12);
  const total = principal + interest;

  const series = useMemo(() => {
    const pts: { m: number; bal: number }[] = [];
    for (let m = 0; m <= tenor; m++) pts.push({ m, bal: principal + (interest * m) / tenor });
    return pts;
  }, [principal, interest, tenor]);

  const chartOption: EChartsOption = useMemo(
    () => ({
      grid: { left: 8, right: 16, top: 20, bottom: 8, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#291d11",
        borderWidth: 0,
        textStyle: { color: "#fff", fontFamily: "Plus Jakarta Sans" },
        formatter: (params: any) => {
          const p = Array.isArray(params) ? params[0] : params;
          const m = p.dataIndex as number;
          const bal = series[m].bal;
          return (
            `<b>Bulan ${m}</b><br/>Saldo: <b>${rp(bal)}</b>` +
            (m > 0 ? `<br/>Bunga terkumpul: +${rp(bal - principal)}` : "")
          );
        },
      },
      xAxis: {
        type: "category",
        data: series.map((s) => (s.m === 0 ? "Mulai" : `Bln ${s.m}`)),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: "#ede3d5" } },
        axisLabel: { color: "#a79880", fontFamily: "Plus Jakarta Sans" },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#f5eee3" } },
        axisLabel: {
          color: "#a79880",
          fontFamily: "Plus Jakarta Sans",
          formatter: (v: number) => rpShort(v),
        },
      },
      series: [
        {
          type: "line",
          smooth: true,
          symbol: "circle",
          symbolSize: 7,
          data: series.map((s) => Math.round(s.bal)),
          lineStyle: { width: 3, color: "#f97316" },
          itemStyle: { color: "#f97316", borderColor: "#fff", borderWidth: 2 },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(249,115,22,.35)" },
                { offset: 1, color: "rgba(249,115,22,0)" },
              ],
            },
          },
        },
      ],
    }),
    [series, principal],
  );

  async function open() {
    if (principal < 1000000) return;
    setSaving(true);
    setMsg(null);
    try {
      await api("POST", "/api/deposits", { amount: principal, tenorMonths: tenor });
      setMsg({
        type: "info",
        text: `Deposito ${rp(principal)} berhasil dibuka — cair ${tenor} bulan lagi.`,
      });
      loadDeposits();
    } catch (e: any) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      active="deposito"
      title="Deposito"
      sub="Kunci uang nganggur, bunganya jelas dari awal"
    >
      <div style={{ maxWidth: 1080, margin: "0 auto" }} className="stack fade-up">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1.15fr",
            gap: 20,
            alignItems: "stretch",
          }}
          className="dash-cols"
        >
          {/* Kalkulator */}
          <Card className="card-pad-lg" style={{ display: "flex", flexDirection: "column" }}>
            <label className="label" style={{ display: "block", marginBottom: 8 }}>
              Nominal deposito
            </label>
            <div className="input-icon" style={{ marginBottom: 18 }}>
              <span className="lead-text">Rp</span>
              <input
                className="input input-lg pad-text tnum"
                value={principal ? principal.toLocaleString("id-ID") : ""}
                onChange={(e) => setAmt(e.target.value.replace(/\D/g, "").slice(0, 12))}
                placeholder="Min. 1.000.000"
                inputMode="numeric"
              />
            </div>
            <label className="label" style={{ display: "block", margin: "14px 0 8px" }}>
              Pilih tenor
            </label>
            <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
              {tenors.map((m) => {
                const on = tenor === m;
                return (
                  <button
                    key={m}
                    onClick={() => setTenor(m)}
                    className={`chip ${on ? "chip-active" : ""}`}
                    style={{
                      flex: 1,
                      height: "auto",
                      padding: "12px 8px",
                      flexDirection: "column",
                      display: "flex",
                      gap: 2,
                      lineHeight: 1.2,
                    }}
                  >
                    <span style={{ fontSize: 15, fontWeight: 800 }}>{m} bulan</span>
                    <span style={{ fontSize: 12, fontWeight: 600, opacity: on ? 0.95 : 0.8 }}>
                      {rates ? Number(rates[String(m)]).toLocaleString("id-ID") : "…"}% p.a.
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="card-inset" style={{ padding: "18px 20px", marginBottom: 20 }}>
              <div className="between" style={{ padding: "5px 0" }}>
                <span className="muted">Estimasi bunga ({tenor} bulan)</span>
                <span className="tnum" style={{ fontWeight: 800, fontSize: 14, color: "#16a34a" }}>
                  + {rp(interest)}
                </span>
              </div>
              <div className="between" style={{ padding: "5px 0" }}>
                <span className="muted">Total saat jatuh tempo</span>
                <span className="tnum" style={{ fontWeight: 800, fontSize: 17 }}>
                  {rp(total)}
                </span>
              </div>
              <div className="faint" style={{ marginTop: 8 }}>
                Sebelum pajak bunga 20%. Dijamin LPS s.d. Rp 2 M.
              </div>
            </div>
            {msg && (
              <div style={{ marginBottom: 14 }}>
                <Alert type={msg.type}>{msg.text}</Alert>
              </div>
            )}
            <button
              className="btn btn-block btn-lift"
              style={{ marginTop: "auto" }}
              onClick={open}
              disabled={saving || principal < 1000000}
            >
              {saving ? (
                <>
                  <Spinner /> Memproses
                </>
              ) : (
                <>
                  <Icon name="lock_clock" size={20} /> Buka Deposito
                </>
              )}
            </button>
            {principal > 0 && principal < 1000000 && (
              <div className="field-error" style={{ marginTop: 8 }}>
                Minimal deposito Rp 1.000.000.
              </div>
            )}
          </Card>

          {/* Chart pertumbuhan */}
          <Card className="card-pad-lg" style={{ display: "flex", flexDirection: "column" }}>
            <div className="between" style={{ marginBottom: 2 }}>
              <h3 style={{ fontSize: 15 }}>Proyeksi pertumbuhan</h3>
              <span className="badge badge-success">
                {rate ? rate.toLocaleString("id-ID") : "…"}% p.a.
              </span>
            </div>
            <p className="muted" style={{ margin: "0 0 8px" }}>
              {principal > 0 ? (
                <>
                  Deposito <b style={{ color: "var(--ink)" }}>{rp(principal)}</b> jadi{" "}
                  <b style={{ color: "var(--primary-dark)" }}>{rp(total)}</b> setelah {tenor} bulan.
                </>
              ) : (
                "Masukkan nominal untuk melihat proyeksinya."
              )}
            </p>
            <div style={{ flex: 1, minHeight: 300 }}>
              <EChart option={chartOption} style={{ height: "100%" }} />
            </div>
          </Card>
        </div>

        {/* Deposito aktif (data asli backend) */}
        <Card>
          <h3 style={{ fontSize: 15, marginBottom: 12 }}>Deposito aktif</h3>
          {deposits === null ? (
            <p className="muted" style={{ margin: 0 }}>
              Memuat…
            </p>
          ) : deposits.length === 0 ? (
            <EmptyState
              icon="trending_up"
              title="Belum ada deposito aktif"
              desc="Deposito yang kamu buka akan tampil di sini."
            />
          ) : (
            <div className="stack-sm stagger">
              {deposits.map((d) => (
                <div className="txn" key={d.id}>
                  <span className="txn-icon txn-in">
                    <Icon name="trending_up" size={21} />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>
                      {formatMoney(d.principal, "IDR")} · {d.tenorMonths} bulan
                    </div>
                    <div className="faint">
                      {Number(d.ratePercent).toLocaleString("id-ID")}% p.a. · cair{" "}
                      {new Date(d.maturityAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </div>
                  </div>
                  <div className="txn-amt tnum" style={{ color: "var(--primary-dark)" }}>
                    {formatMoney(d.totalPayout, "IDR")}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
