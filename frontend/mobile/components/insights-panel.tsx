// Panel Insights (dipakai di dalam tab Riwayat). Donut pengeluaran per kategori +
// legend, rincian per kategori (tap → detail transaksi kategori itu), tren 6 bulan
// (bar, tap ganti bulan), dan kartu insight. Data live dari rekening utama.
import { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../lib/api";
import { Account, SpendPoint, CategorySpend, MonthlySummary, Txn, Page } from "../lib/types";
import { formatMoney, compactIDR } from "../lib/money";
import { txnVisual, isCreditTxn } from "../lib/txn";
import { timeLabel } from "../lib/format";
import { colors, spacing, radius } from "../lib/theme";
import { Card, ErrorBox, EmptyState } from "./ui";
import { Sheet } from "./sheet";
import { DonutChart, DonutSegment } from "./donut-chart";
import { PressableScale } from "./anim";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

const CAT_COLOR: Record<string, string> = {
  FOOD: "#ea580c",
  SHOPPING: "#7c5cf6",
  TRANSPORT: "#0fa8a0",
  BILLS: "#e8a33d",
  ENTERTAINMENT: "#de3b2b",
  TRANSFER: "#3b82f6",
  SAVINGS: "#16a34a",
  OTHERS: "#8c7e70",
};

const CAT_ICON: Record<string, IoniconName> = {
  FOOD: "restaurant",
  SHOPPING: "bag-handle",
  TRANSPORT: "car-sport",
  BILLS: "receipt",
  ENTERTAINMENT: "film",
  TRANSFER: "swap-horizontal",
  SAVINGS: "wallet",
  OTHERS: "ellipsis-horizontal",
};

const catColor = (c: string) => CAT_COLOR[c] ?? colors.primary;
const catIcon = (c: string): IoniconName => CAT_ICON[c] ?? "pricetag";

/** Rentang tanggal (from/to inklusif, YYYY-MM-DD) untuk sebuah bulan "YYYY-MM". */
function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map((x) => parseInt(x, 10));
  const last = new Date(y, m, 0).getDate();
  const mm = String(m).padStart(2, "0");
  return { from: `${month}-01`, to: `${y}-${mm}-${String(last).padStart(2, "0")}` };
}

export function InsightsPanel() {
  const [primary, setPrimary] = useState<string | null>(null);
  const [currency, setCurrency] = useState("IDR");
  const [spending, setSpending] = useState<SpendPoint[] | null>(null);
  const [summary, setSummary] = useState<MonthlySummary | null>(null);
  const [categories, setCategories] = useState<CategorySpend[] | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Drill-down: transaksi untuk kategori terpilih.
  const [selected, setSelected] = useState<CategorySpend | null>(null);
  const [catTxns, setCatTxns] = useState<Txn[] | null>(null);

  useEffect(() => {
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => {
        const main = accs.find((a) => (a.category ?? "MAIN") === "MAIN") ?? accs[0];
        setPrimary(main?.accountNumber ?? null);
        setCurrency(main?.currency ?? "IDR");
      })
      .catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    if (!primary) return;
    api<SpendPoint[]>("GET", `/api/accounts/${primary}/spending?months=6`)
      .then((pts) => {
        setSpending(pts);
        const latest = pts[pts.length - 1];
        if (latest && !month) setMonth(`${latest.year}-${String(latest.month).padStart(2, "0")}`);
      })
      .catch(() => setSpending([]));
  }, [primary]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!primary || !month) return;
    api<MonthlySummary>("GET", `/api/accounts/${primary}/summary?month=${month}`).then(setSummary).catch(() => setSummary(null));
    api<CategorySpend[]>("GET", `/api/accounts/${primary}/spending-by-category?month=${month}`).then(setCategories).catch(() => setCategories([]));
  }, [primary, month]);

  const maxSpend = useMemo(() => Math.max(1, ...(spending ?? []).map((p) => Number(p.total))), [spending]);
  const catTotal = useMemo(() => (categories ?? []).reduce((a, c) => a + Number(c.total), 0), [categories]);
  const segments: DonutSegment[] = useMemo(
    () => (categories ?? []).map((c) => ({ key: c.category, value: Number(c.total), color: catColor(c.category) })),
    [categories]
  );

  function openCategory(c: CategorySpend) {
    if (!primary || !month) return;
    setSelected(c);
    setCatTxns(null);
    const { from, to } = monthRange(month);
    api<Page<Txn>>("GET", `/api/accounts/${primary}/transactions?category=${c.category}&from=${from}&to=${to}&size=50`)
      .then((p) => setCatTxns(p.content))
      .catch(() => setCatTxns([]));
  }

  const monthLabel = useMemo(() => {
    if (!month) return "";
    const [y, m] = month.split("-").map((x) => parseInt(x, 10));
    const names = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    return `${names[m - 1]} ${y}`;
  }, [month]);

  return (
    <View>
      {err ? <ErrorBox message={err} /> : null}

      <View style={styles.summaryRow}>
        <Card style={[styles.summaryCard, { marginRight: spacing.sm }]}>
          <Text style={styles.sumLabel}>Pemasukan</Text>
          <Text style={[styles.sumValue, { color: colors.success }]}>{summary ? formatMoney(summary.totalIn, currency) : "—"}</Text>
        </Card>
        <Card style={styles.summaryCard}>
          <Text style={styles.sumLabel}>Pengeluaran</Text>
          <Text style={[styles.sumValue, { color: colors.primary }]}>{summary ? formatMoney(summary.totalOut, currency) : "—"}</Text>
        </Card>
      </View>

      {/* Donut + legend */}
      <Text style={styles.section}>Pengeluaran per kategori</Text>
      <Card>
        <Text style={styles.cardSub}>{monthLabel}</Text>
        {categories === null ? (
          <EmptyState text="Memuat…" />
        ) : categories.length === 0 ? (
          <EmptyState icon="pie-chart-outline" text="Belum ada pengeluaran bulan ini." />
        ) : (
          <View style={styles.donutRow}>
            <DonutChart segments={segments} centerTop="Total" centerMain={compactIDR(catTotal)} />
            <View style={styles.legend}>
              {categories.map((c) => {
                const pct = catTotal > 0 ? Math.round((Number(c.total) / catTotal) * 100) : 0;
                return (
                  <View key={c.category} style={styles.legendRow}>
                    <View style={[styles.legendDot, { backgroundColor: catColor(c.category) }]} />
                    <Text style={styles.legendName} numberOfLines={1}>{c.label}</Text>
                    <Text style={styles.legendPct}>{pct}%</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </Card>

      {/* Rincian per kategori (tap → detail) */}
      {categories && categories.length > 0 ? (
        <Card style={{ marginTop: spacing.md }}>
          <Text style={styles.cardTitle}>Rincian</Text>
          <Text style={styles.cardSub}>Ketuk kategori untuk lihat transaksinya</Text>
          {categories.map((c, i) => {
            const pct = catTotal > 0 ? Math.round((Number(c.total) / catTotal) * 100) : 0;
            const barPct = categories[0] ? Math.round((Number(c.total) / Number(categories[0].total)) * 100) : 0;
            const color = catColor(c.category);
            return (
              <PressableScale key={c.category} scaleTo={0.98} onPress={() => openCategory(c)} style={[styles.detailRow, i > 0 && styles.detailBorder]}>
                <View style={styles.detailHead}>
                  <View style={[styles.detailIcon, { backgroundColor: color + "22" }]}>
                    <Ionicons name={catIcon(c.category)} size={17} color={color} />
                  </View>
                  <Text style={styles.detailName}>{c.label}</Text>
                  <Text style={styles.detailPct}>{pct}%</Text>
                  <Text style={styles.detailAmount}>{formatMoney(c.total, currency)}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.faint} />
                </View>
                <View style={styles.detailBarWrap}>
                  <View style={[styles.detailBar, { width: `${barPct}%`, backgroundColor: color }]} />
                </View>
              </PressableScale>
            );
          })}
        </Card>
      ) : null}

      {/* Tren 6 bulan */}
      <Text style={styles.section}>Tren pengeluaran 6 bulan</Text>
      <Card>
        {spending === null ? (
          <EmptyState text="Memuat…" />
        ) : spending.length === 0 ? (
          <EmptyState icon="bar-chart-outline" text="Belum ada data." />
        ) : (
          <View style={styles.chart}>
            {spending.map((p) => {
              const h = Math.round((Number(p.total) / maxSpend) * 120) || 2;
              const key = `${p.year}-${String(p.month).padStart(2, "0")}`;
              const active = key === month;
              return (
                <Pressable key={key} style={styles.barCol} onPress={() => setMonth(key)}>
                  <Text style={styles.barValue}>{compactIDR(p.total)}</Text>
                  <View style={[styles.bar, { height: h, backgroundColor: active ? colors.primary : colors.primarySoftBorder }]} />
                  <Text style={[styles.barLabel, active && { color: colors.primary, fontWeight: "800" }]}>{p.label}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </Card>

      {/* Drill-down: transaksi per kategori */}
      <Sheet visible={!!selected} onClose={() => setSelected(null)} title={selected?.label ?? ""}>
        {selected ? (
          <>
            <View style={styles.sheetHead}>
              <View style={[styles.detailIcon, { backgroundColor: catColor(selected.category) + "22" }]}>
                <Ionicons name={catIcon(selected.category)} size={18} color={catColor(selected.category)} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTotal}>{formatMoney(selected.total, currency)}</Text>
                <Text style={styles.sheetMeta}>
                  {monthLabel}
                  {catTxns ? ` · ${catTxns.length} transaksi` : ""}
                </Text>
              </View>
            </View>

            {catTxns === null ? (
              <EmptyState text="Memuat transaksi…" />
            ) : catTxns.length === 0 ? (
              <EmptyState icon="receipt-outline" text="Tidak ada transaksi pada kategori ini." />
            ) : (
              <ScrollView style={styles.txnList} showsVerticalScrollIndicator={false}>
                {catTxns.map((t, i) => {
                  const v = txnVisual(t);
                  const credit = isCreditTxn(t);
                  return (
                    <View key={t.id} style={[styles.txnRow, i > 0 && styles.detailBorder]}>
                      <View style={[styles.txnIcon, { backgroundColor: v.bg }]}>
                        <Ionicons name={v.icon} size={18} color={v.fg} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.txnTitle} numberOfLines={1}>{t.description || t.type}</Text>
                        <Text style={styles.txnSub} numberOfLines={1}>{t.counterpartyAccount || t.categoryLabel || t.type}</Text>
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text style={[styles.txnAmount, { color: credit ? colors.success : colors.ink }]}>
                          {credit ? "+ " : "- "}{formatMoney(t.amount, currency)}
                        </Text>
                        <Text style={styles.txnTime}>{timeLabel(t.createdAt)}</Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </>
        ) : null}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryRow: { flexDirection: "row", marginTop: spacing.sm },
  summaryCard: { flex: 1 },
  sumLabel: { fontSize: 13, color: colors.muted },
  sumValue: { fontSize: 17, fontWeight: "800", marginTop: 4 },

  section: { fontSize: 15, fontWeight: "800", color: colors.ink, letterSpacing: -0.3, marginTop: spacing.xl, marginBottom: spacing.sm },
  cardTitle: { fontSize: 14, fontWeight: "800", color: colors.ink },
  cardSub: { fontSize: 11.5, color: colors.muted, marginTop: 2, marginBottom: 14 },

  donutRow: { flexDirection: "row", alignItems: "center", gap: 18 },
  legend: { flex: 1, gap: 9 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  legendDot: { width: 9, height: 9, borderRadius: 3 },
  legendName: { flex: 1, fontSize: 11.5, fontWeight: "600", color: colors.ink },
  legendPct: { fontSize: 11, fontWeight: "700", color: colors.sub, fontVariant: ["tabular-nums"] },

  detailRow: { paddingVertical: 11 },
  detailBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  detailHead: { flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 7 },
  detailIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  detailName: { flex: 1, fontSize: 12.5, fontWeight: "700", color: colors.ink },
  detailPct: { fontSize: 11, fontWeight: "700", color: colors.muted, fontVariant: ["tabular-nums"] },
  detailAmount: { fontSize: 12.5, fontWeight: "800", color: colors.ink, fontVariant: ["tabular-nums"] },
  detailBarWrap: { height: 7, borderRadius: 4, backgroundColor: colors.track, overflow: "hidden" },
  detailBar: { height: 7, borderRadius: 4 },

  chart: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", height: 180, paddingTop: 10 },
  barCol: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 6 },
  bar: { width: 22, borderRadius: 6 },
  barValue: { fontSize: 9.5, color: colors.muted },
  barLabel: { fontSize: 11.5, color: colors.muted2 },

  sheetHead: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: spacing.md },
  sheetTotal: { fontSize: 20, fontWeight: "800", color: colors.ink, letterSpacing: -0.4 },
  sheetMeta: { fontSize: 12, color: colors.muted, marginTop: 1 },

  txnList: { maxHeight: 360 },
  txnRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  txnIcon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  txnTitle: { fontSize: 13, fontWeight: "600", color: colors.ink },
  txnSub: { fontSize: 11, color: colors.muted, marginTop: 2 },
  txnAmount: { fontSize: 13, fontWeight: "700" },
  txnTime: { fontSize: 10.5, color: colors.faint, marginTop: 2 },
});
