// Deposito berjangka. Pilih nominal (MoneyInput) + tenor (kartu), lihat proyeksi
// pertumbuhan compound 10 tahun (grafik gelap SVG), ringkasan bunga, buka
// deposito, dan daftar deposito aktif. Backend rates/open/list dipertahankan.
import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import Svg, { Defs, LinearGradient, Stop, Line, Path, Circle } from "react-native-svg";
import { api } from "../lib/api";
import { Deposit } from "../lib/types";
import { formatMoney } from "../lib/money";
import { formatDate } from "../lib/format";
import { colors, spacing } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Card, Button, MoneyInput, ErrorBox, EmptyState, Pill, SectionHeader, Divider } from "../components/ui";
import { Ionicons } from "@expo/vector-icons";

const MIN = 1_000_000;
const AMOUNT_PRESETS = [
  { label: "1 jt", value: "1000000" },
  { label: "5 jt", value: "5000000" },
  { label: "10 jt", value: "10000000" },
  { label: "50 jt", value: "50000000" },
];

export default function DepositoScreen() {
  const [rates, setRates] = useState<Record<string, string>>({ "3": "4.00", "6": "4.50", "12": "5.25" });
  const [deposits, setDeposits] = useState<Deposit[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [amt, setAmt] = useState("10000000");
  const [tenor, setTenor] = useState(6);
  const [year, setYear] = useState(10);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const loadDeposits = useCallback(() => {
    api<Deposit[]>("GET", "/api/deposits/me").then(setDeposits).catch(() => setDeposits([]));
  }, []);

  useEffect(() => {
    api<Record<string, string>>("GET", "/api/deposits/rates")
      .then((r) => { setRates(r); if (!r[String(tenor)]) setTenor(Number(Object.keys(r)[0])); })
      .catch(() => {});
    loadDeposits();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tenors = useMemo(() => Object.keys(rates).map(Number).sort((a, b) => a - b), [rates]);
  const principal = parseInt(amt.replace(/\D/g, "") || "0", 10) || 0;
  const rate = Number(rates[String(tenor)] ?? 0) / 100;
  const firstInterest = Math.round(principal * rate * (tenor / 12));

  async function submit() {
    if (principal < MIN) { setFormErr(`Minimal deposito ${formatMoney(MIN, "IDR")}`); return; }
    setSaving(true);
    setFormErr(null);
    try {
      await api("POST", "/api/deposits", { amount: principal, tenorMonths: tenor });
      setAmt("10000000");
      loadDeposits();
    } catch (e: any) {
      setFormErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Deposito" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {err ? <ErrorBox message={err} /> : null}

        {/* Nominal */}
        <MoneyInput
          label="Nominal deposito"
          value={amt}
          onChangeText={setAmt}
          placeholder="Min. 1.000.000"
          presets={AMOUNT_PRESETS}
          onPreset={setAmt}
          containerStyle={{ marginBottom: spacing.md }}
        />

        {/* Tenor */}
        <Text style={styles.fieldLabel}>Tenor</Text>
        <View style={styles.tenorRow}>
          {tenors.map((t) => {
            const on = tenor === t;
            const r = Number(rates[String(t)] ?? 0);
            return (
              <Pressable key={t} onPress={() => setTenor(t)} style={[styles.tenorCard, on && styles.tenorCardOn]}>
                <Text style={[styles.tenorLabel, on && styles.tenorLabelOn]}>{t} bln</Text>
                <Text style={[styles.tenorRate, on && styles.tenorRateOn]}>{r.toLocaleString("id-ID", { minimumFractionDigits: 2 })}% p.a.</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Grafik proyeksi compound 10 tahun */}
        <ProjectionChart principal={principal || MIN} tenor={tenor} rate={rate} year={year} onSelectYear={setYear} />

        {/* Ringkasan orange */}
        <View style={styles.summaryBox}>
          <View style={styles.sumRow}>
            <Text style={styles.sumLabLeft}>Bunga tenor pertama ({tenor} bulan)</Text>
            <Text style={styles.sumInterest}>+ {formatMoney(firstInterest, "IDR")}</Text>
          </View>
          <View style={styles.sumRow}>
            <Text style={styles.sumLabLeft}>Saat jatuh tempo</Text>
            <Text style={styles.sumTotal}>{formatMoney(principal + firstInterest, "IDR")}</Text>
          </View>
          <Text style={styles.sumNote}>Sebelum pajak bunga 20% · Dijamin LPS s.d. Rp 2 M</Text>
        </View>

        {formErr ? <ErrorBox message={formErr} /> : null}
        <Button title="Buka Deposito" onPress={submit} loading={saving} style={{ marginTop: spacing.md, marginBottom: spacing.sm }} />

        {/* Deposito aktif */}
        <SectionHeader title="Deposito aktif" />
        {deposits === null ? (
          <Card soft><EmptyState text="Memuat…" /></Card>
        ) : deposits.length === 0 ? (
          <Card soft><EmptyState icon="trending-up-outline" text="Belum ada deposito. Mulai dari Rp 1 juta." /></Card>
        ) : (
          deposits.map((d) => (
            <Card key={d.id} style={{ marginBottom: spacing.md }}>
              <View style={styles.depTop}>
                <Text style={styles.depPrincipal}>{formatMoney(d.principal, "IDR")}</Text>
                <Pill label={d.status} tone={d.status === "ACTIVE" ? "success" : "neutral"} />
              </View>
              <Divider />
              <DepRow label="Tenor" value={`${d.tenorMonths} bulan`} />
              <DepRow label="Bunga" value={`${Number(d.ratePercent).toFixed(2)}% · ${formatMoney(d.interest, "IDR")}`} />
              <DepRow label="Total cair" value={formatMoney(d.totalPayout, "IDR")} />
              <DepRow label="Jatuh tempo" value={formatDate(d.maturityAt)} />
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
}

/** Kartu gelap berisi SVG proyeksi compound 10 tahun + marker tahun (tappable). */
function ProjectionChart({
  principal,
  tenor,
  rate,
  year,
  onSelectYear,
}: {
  principal: number;
  tenor: number;
  rate: number;
  year: number;
  onSelectYear: (y: number) => void;
}) {
  const perTenor = rate * tenor / 12;
  const cyclesPerYear = 12 / tenor;
  const values: number[] = [];
  for (let y = 1; y <= 10; y++) values.push(principal * Math.pow(1 + perTenor, cyclesPerYear * y));
  const maxV = values[9] || 1;

  const W = 300, H = 100, padX = 4;
  const pts = values.map((v, i) => [
    padX + (i * (W - 2 * padX)) / (values.length - 1),
    H - (v / maxV) * (H - 6) - 3,
  ]);
  let line = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const cx = (x0 + x1) / 2;
    line += ` C ${cx.toFixed(1)} ${y0.toFixed(1)}, ${cx.toFixed(1)} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  const area = `${line} L ${pts[pts.length - 1][0].toFixed(1)} ${H} L ${pts[0][0].toFixed(1)} ${H} Z`;
  const idx = Math.max(0, Math.min(9, year - 1));
  const mark = pts[idx];
  const selV = Math.round(values[idx] || 0);
  const gain = selV - principal;

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHead}>
        <Text style={styles.chartTitle}>Proyeksi pertumbuhan</Text>
        <View style={styles.rollBadge}>
          <Ionicons name="refresh" size={13} color="#FDBA74" />
          <Text style={styles.rollText}>ROLL-OVER 10 TAHUN</Text>
        </View>
      </View>
      <Text style={styles.chartSub}>Kalau bunga terus diputar (compound), uangmu jadi:</Text>

      <View style={styles.chartArea}>
        <Svg viewBox="0 0 300 100" width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="dpGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#FB923C" stopOpacity="0.5" />
              <Stop offset="100%" stopColor="#FB923C" stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Line x1="0" y1="25" x2="300" y2="25" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <Line x1="0" y1="50" x2="300" y2="50" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <Line x1="0" y1="75" x2="300" y2="75" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <Path d={area} fill="url(#dpGrad)" />
          <Path d={line} fill="none" stroke="#FB923C" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={mark[0]} cy={mark[1]} r="4.5" fill="#FBF8F3" stroke="#F97316" strokeWidth="2.5" />
        </Svg>
        {/* Zona tahun tappable */}
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <View style={{ flex: 1, flexDirection: "row" }}>
            {values.map((_, i) => (
              <Pressable key={i} style={{ flex: 1 }} onPress={() => onSelectYear(i + 1)} />
            ))}
          </View>
        </View>
      </View>

      <View style={styles.yearAxis}>
        <Text style={styles.yearTick}>Th 1</Text>
        <Text style={styles.yearTick}>Th 5</Text>
        <Text style={styles.yearTick}>Th 10</Text>
      </View>

      <View style={styles.chartFooter}>
        <View>
          <Text style={styles.footLabel}>Nilai di tahun ke-{year}</Text>
          <Text style={styles.footValue}>{formatMoney(selV, "IDR")}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.footLabel}>Total bunga</Text>
          <Text style={styles.footGain}>+ {formatMoney(gain, "IDR")}</Text>
        </View>
      </View>
    </View>
  );
}

function DepRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.depRow}>
      <Text style={styles.depLabel}>{label}</Text>
      <Text style={styles.depValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 40 },

  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.muted2, marginBottom: 7 },

  /* tenor cards */
  tenorRow: { flexDirection: "row", gap: 8, marginBottom: spacing.md },
  tenorCard: {
    flex: 1, paddingVertical: 9, paddingHorizontal: 6, borderRadius: 12, alignItems: "center",
    borderWidth: 1.5, borderColor: colors.borderInput, backgroundColor: colors.surface,
  },
  tenorCardOn: { borderColor: colors.primary, backgroundColor: "#FEF0E3" },
  tenorLabel: { fontSize: 13.5, fontWeight: "800", color: colors.inkDeep },
  tenorLabelOn: { color: "#C2410C" },
  tenorRate: { fontSize: 10.5, marginTop: 1, color: colors.muted },
  tenorRateOn: { color: "#C2410C" },

  /* grafik gelap */
  chartCard: { backgroundColor: "#291D11", borderRadius: 18, padding: 16, paddingBottom: 14, marginBottom: 14 },
  chartHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 2 },
  chartTitle: { fontSize: 12.5, fontWeight: "700", color: "#fff" },
  rollBadge: { flexDirection: "row", alignItems: "center", gap: 5 },
  rollText: { fontSize: 10, fontWeight: "700", color: "#FDBA74" },
  chartSub: { fontSize: 10.5, color: "rgba(255,255,255,0.5)", marginBottom: 12 },
  chartArea: { position: "relative", height: 112, marginTop: 2 },
  yearAxis: { flexDirection: "row", justifyContent: "space-between", marginTop: 6, paddingHorizontal: 2 },
  yearTick: { fontSize: 9, color: "rgba(255,255,255,0.4)" },
  chartFooter: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    marginTop: 12, paddingTop: 11, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.12)",
  },
  footLabel: { fontSize: 10, color: "rgba(255,255,255,0.5)" },
  footValue: { fontSize: 17, fontWeight: "800", color: "#FDBA74", fontVariant: ["tabular-nums"], marginTop: 1 },
  footGain: { fontSize: 13, fontWeight: "700", color: "#4ADE80", fontVariant: ["tabular-nums"], marginTop: 1 },

  /* ringkasan orange */
  summaryBox: { backgroundColor: "#FEF0E3", borderRadius: 13, paddingHorizontal: 15, paddingVertical: 12, marginBottom: 4 },
  sumRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingVertical: 3 },
  sumLabLeft: { color: "#8C6A45", fontSize: 11.5, flexShrink: 1 },
  sumInterest: { fontWeight: "800", fontSize: 12, color: colors.success, fontVariant: ["tabular-nums"] },
  sumTotal: { fontWeight: "800", fontSize: 13.5, color: colors.ink, fontVariant: ["tabular-nums"] },
  sumNote: { fontSize: 9.5, color: "#B08D5F", marginTop: 5 },

  /* deposito aktif */
  depTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  depPrincipal: { fontSize: 18, fontWeight: "800", color: colors.ink },
  depRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 },
  depLabel: { fontSize: 13.5, color: colors.muted },
  depValue: { fontSize: 13.5, fontWeight: "600", color: colors.ink },
});
