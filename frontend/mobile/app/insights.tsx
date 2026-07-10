// Insights pengeluaran. Ringkasan pemasukan/pengeluaran bulan terpilih, tren
// pengeluaran 6 bulan (bar), dan breakdown per kategori.
import { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { api } from "../lib/api";
import { Account, SpendPoint, CategorySpend, MonthlySummary } from "../lib/types";
import { formatMoney, compactIDR, toMinorUnits } from "../lib/money";
import { colors, spacing, radius } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Card, ErrorBox, EmptyState, SectionHeader } from "../components/ui";

const CAT_COLOR: Record<string, string> = {
  FOOD: "#f97316",
  SHOPPING: "#e8a33d",
  TRANSPORT: "#16a34a",
  BILLS: "#de3b2b",
  ENTERTAINMENT: "#8b5cf6",
  TRANSFER: "#0ea5e9",
  SAVINGS: "#c2410c",
};

export default function InsightsScreen() {
  const [primary, setPrimary] = useState<string | null>(null);
  const [spending, setSpending] = useState<SpendPoint[] | null>(null);
  const [summary, setSummary] = useState<MonthlySummary | null>(null);
  const [categories, setCategories] = useState<CategorySpend[] | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => {
        const main = accs.find((a) => (a.category ?? "MAIN") === "MAIN") ?? accs[0];
        setPrimary(main?.accountNumber ?? null);
      })
      .catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    if (!primary) return;
    api<SpendPoint[]>("GET", `/api/accounts/${primary}/spending?months=6`)
      .then((pts) => {
        setSpending(pts);
        const latest = pts[pts.length - 1];
        if (latest && !month) {
          setMonth(`${latest.year}-${String(latest.month).padStart(2, "0")}`);
        }
      })
      .catch(() => setSpending([]));
  }, [primary]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!primary || !month) return;
    api<MonthlySummary>("GET", `/api/accounts/${primary}/summary?month=${month}`).then(setSummary).catch(() => setSummary(null));
    api<CategorySpend[]>("GET", `/api/accounts/${primary}/spending-by-category?month=${month}`).then(setCategories).catch(() => setCategories([]));
  }, [primary, month]);

  const maxSpend = useMemo(() => {
    const vals = (spending ?? []).map((p) => Number(p.total));
    return Math.max(1, ...vals);
  }, [spending]);

  const catTotal = useMemo(
    () => (categories ?? []).reduce((a, c) => a + Number(c.total), 0),
    [categories]
  );

  return (
    <View style={styles.container}>
      <AppHeader title="Insights" subtitle="Ke mana uangmu pergi" />
      <View style={styles.pad}>
        {err ? <ErrorBox message={err} /> : null}

        {/* Summary */}
        <View style={styles.summaryRow}>
          <Card style={[styles.summaryCard, { marginRight: spacing.sm }]}>
            <Text style={styles.sumLabel}>Pemasukan</Text>
            <Text style={[styles.sumValue, { color: colors.success }]}>
              {summary ? formatMoney(summary.totalIn, "IDR") : "—"}
            </Text>
          </Card>
          <Card style={styles.summaryCard}>
            <Text style={styles.sumLabel}>Pengeluaran</Text>
            <Text style={[styles.sumValue, { color: colors.primary }]}>
              {summary ? formatMoney(summary.totalOut, "IDR") : "—"}
            </Text>
          </Card>
        </View>

        {/* Trend 6 bulan */}
        <SectionHeader title="Tren pengeluaran 6 bulan" />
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

        {/* Kategori */}
        <SectionHeader title="Pengeluaran per kategori" />
        <Card>
          {categories === null ? (
            <EmptyState text="Memuat…" />
          ) : categories.length === 0 ? (
            <EmptyState icon="pie-chart-outline" text="Belum ada pengeluaran bulan ini." />
          ) : (
            categories.map((c) => {
              const pct = catTotal > 0 ? Math.round((Number(c.total) / catTotal) * 100) : 0;
              const color = CAT_COLOR[c.category] ?? colors.primary;
              return (
                <View key={c.category} style={styles.catRow}>
                  <View style={styles.catHeader}>
                    <View style={[styles.catDot, { backgroundColor: color }]} />
                    <Text style={styles.catLabel}>{c.label}</Text>
                    <Text style={styles.catAmount}>{formatMoney(c.total, "IDR")}</Text>
                  </View>
                  <View style={styles.catBarWrap}>
                    <View style={[styles.catBar, { width: `${pct}%`, backgroundColor: color }]} />
                  </View>
                </View>
              );
            })
          )}
        </Card>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  pad: { paddingHorizontal: spacing.lg, paddingBottom: 40 },

  summaryRow: { flexDirection: "row", marginTop: spacing.sm },
  summaryCard: { flex: 1 },
  sumLabel: { fontSize: 13, color: colors.muted },
  sumValue: { fontSize: 17, fontWeight: "800", marginTop: 4 },

  chart: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", height: 180, paddingTop: 10 },
  barCol: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 6 },
  bar: { width: 22, borderRadius: 6 },
  barValue: { fontSize: 9.5, color: colors.muted },
  barLabel: { fontSize: 11.5, color: colors.muted2 },

  catRow: { marginVertical: 7 },
  catHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  catDot: { width: 10, height: 10, borderRadius: 5 },
  catLabel: { fontSize: 14, color: colors.ink, fontWeight: "600", flex: 1 },
  catAmount: { fontSize: 13.5, color: colors.muted2, fontWeight: "600" },
  catBarWrap: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceSoft, overflow: "hidden" },
  catBar: { height: 8, borderRadius: 4 },
});
