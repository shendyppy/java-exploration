// Tab Riwayat. Dua tampilan (segmented): Transaksi & Insights.
// - Transaksi: filter (Semua/Masuk/Keluar), dikelompokkan per hari, tap → detail.
// - Insights: ringkasan + tren + kategori (InsightsPanel), dibuka juga dari Profil.
// Data live + pagination "muat lagi".
import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { api } from "../../lib/api";
import { Account, Txn, Page } from "../../lib/types";
import { formatMoney } from "../../lib/money";
import { formatDate } from "../../lib/format";
import { txnVisual, isCreditTxn } from "../../lib/txn";
import { colors, spacing, radius } from "../../lib/theme";
import { Screen, EmptyState, ErrorBox } from "../../components/ui";
import { TxnSheet } from "../../components/txn-sheet";
import { InsightsPanel } from "../../components/insights-panel";
import { PressableScale, FadeSlideIn } from "../../components/anim";
import { Ionicons } from "@expo/vector-icons";

const SIZE = 20;
type Filter = "all" | "in" | "out";
type View2 = "transaksi" | "insights";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "in", label: "Masuk" },
  { key: "out", label: "Keluar" },
];

function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  const now = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / 86400000);
  if (diff <= 0) return "Hari Ini";
  if (diff === 1) return "Kemarin";
  return formatDate(iso);
}

function timeLabel(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export default function RiwayatScreen() {
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<View2>(params.view === "insights" ? "insights" : "transaksi");
  const [account, setAccount] = useState<Account | null>(null);
  const [items, setItems] = useState<Txn[]>([]);
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<Txn | null>(null);

  useEffect(() => { if (params.view === "insights") setView("insights"); }, [params.view]);

  const loadAccount = useCallback(async () => {
    try {
      const accs = await api<Account[]>("GET", "/api/accounts/me");
      setAccount(accs.find((a) => (a.category ?? "MAIN") === "MAIN") ?? accs[0] ?? null);
    } catch (e: any) {
      setErr(e.message);
    }
  }, []);

  const fetchPage = useCallback(
    async (p: number) => {
      if (!account) return;
      setLoading(true);
      setErr(null);
      try {
        const res = await api<Page<Txn>>(
          "GET",
          `/api/accounts/${account.accountNumber}/transactions?page=${p}&size=${SIZE}`
        );
        setItems((prev) => (p === 0 ? res.content : [...prev, ...res.content]));
        setPage(p);
        setLast(p + 1 >= (res.totalPages ?? 1));
      } catch (e: any) {
        setErr(e.message);
      } finally {
        setLoading(false);
      }
    },
    [account]
  );

  useFocusEffect(useCallback(() => { loadAccount(); }, [loadAccount]));
  useEffect(() => { if (account) fetchPage(0); }, [account, fetchPage]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchPage(0);
    setRefreshing(false);
  }, [fetchPage]);

  const currency = account?.currency ?? "IDR";

  const groups = useMemo(() => {
    const filtered = items.filter((t) =>
      filter === "all" ? true : filter === "in" ? isCreditTxn(t) : !isCreditTxn(t)
    );
    const map = new Map<string, Txn[]>();
    for (const t of filtered) {
      const label = dayLabel(t.createdAt);
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(t);
    }
    return Array.from(map, ([label, txns]) => ({ label, txns }));
  }, [items, filter]);

  return (
    <Screen refreshing={view === "transaksi" ? refreshing : undefined} onRefresh={view === "transaksi" ? onRefresh : undefined}>
      <Text style={styles.h1}>Riwayat</Text>

      {/* View switch */}
      <View style={styles.viewSwitch}>
        {([["transaksi", "Transaksi"], ["insights", "Insights"]] as const).map(([key, label]) => {
          const on = view === key;
          return (
            <Pressable key={key} style={[styles.viewBtn, on && styles.viewBtnOn]} onPress={() => setView(key)}>
              <Text style={[styles.viewText, on && styles.viewTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {view === "insights" ? (
        <FadeSlideIn key="insights" duration={240}>
          <InsightsPanel />
        </FadeSlideIn>
      ) : (
        <>
          <View style={styles.filters}>
            {FILTERS.map((f) => {
              const on = filter === f.key;
              return (
                <Pressable key={f.key} style={[styles.filterBtn, on && styles.filterBtnOn]} onPress={() => setFilter(f.key)}>
                  <Text style={[styles.filterText, on && styles.filterTextOn]}>{f.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {err ? <ErrorBox message={err} /> : null}

          {/* Key per-filter → re-animate (fade+slide) tiap ganti filter, memberi
              transisi halus meski data difilter di sisi klien (tanpa fetch). */}
          <FadeSlideIn key={filter} duration={220} offset={8}>
            {groups.length === 0 && !loading ? (
              <View style={styles.emptyCard}>
                <EmptyState icon="time-outline" text="Belum ada transaksi pada filter ini." />
              </View>
            ) : (
              groups.map((g) => (
                <View key={g.label}>
                  <Text style={styles.groupLabel}>{g.label}</Text>
                  <View style={styles.card}>
                    {g.txns.map((t, i) => {
                      const v = txnVisual(t);
                      const credit = isCreditTxn(t);
                      return (
                        <PressableScale key={t.id} scaleTo={0.98} onPress={() => setSelected(t)} style={[styles.row, i > 0 && styles.rowBorder]}>
                          <View style={[styles.rowIcon, { backgroundColor: v.bg }]}>
                            <Ionicons name={v.icon} size={19} color={v.fg} />
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.rowTitle} numberOfLines={1}>{t.description || t.type}</Text>
                            <Text style={styles.rowSub} numberOfLines={1}>{t.counterpartyAccount || t.categoryLabel || t.type}</Text>
                          </View>
                          <View style={{ alignItems: "flex-end" }}>
                            <Text style={[styles.amount, { color: credit ? colors.success : colors.ink }]}>
                              {credit ? "+ " : "- "}{formatMoney(t.amount, currency)}
                            </Text>
                            <Text style={styles.time}>{timeLabel(t.createdAt)}</Text>
                          </View>
                        </PressableScale>
                      );
                    })}
                  </View>
                </View>
              ))
            )}
          </FadeSlideIn>

          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} />
          ) : !last && items.length > 0 ? (
            <Pressable style={styles.loadMore} onPress={() => fetchPage(page + 1)}>
              <Text style={styles.loadMoreText}>Muat lebih banyak</Text>
              <Ionicons name="chevron-down" size={16} color={colors.primary} />
            </Pressable>
          ) : null}

          <TxnSheet txn={selected} currency={currency} onClose={() => setSelected(null)} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 20, fontWeight: "800", color: colors.ink, letterSpacing: -0.5, marginTop: spacing.sm, marginBottom: spacing.md },

  viewSwitch: { flexDirection: "row", gap: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 4, borderRadius: radius.md, marginBottom: spacing.md },
  viewBtn: { flex: 1, height: 34, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  viewBtnOn: { backgroundColor: colors.primary },
  viewText: { fontSize: 12.5, fontWeight: "700", color: colors.sub },
  viewTextOn: { color: colors.white },

  filters: { flexDirection: "row", gap: 7, backgroundColor: colors.surfaceSoft, padding: 4, borderRadius: radius.md, marginBottom: spacing.md },
  filterBtn: { flex: 1, height: 30, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  filterBtnOn: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primarySoftBorder },
  filterText: { fontSize: 12, fontWeight: "700", color: colors.sub },
  filterTextOn: { color: colors.primaryDark },

  groupLabel: { fontSize: 11.5, fontWeight: "700", color: colors.muted, letterSpacing: 0.3, marginTop: spacing.md, marginBottom: 7, marginLeft: 2 },

  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: 14 },
  emptyCard: { backgroundColor: colors.surfaceSoft, borderRadius: radius.lg, marginTop: spacing.md },

  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 13, fontWeight: "600", color: colors.ink },
  rowSub: { fontSize: 11, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 13, fontWeight: "700" },
  time: { fontSize: 10.5, color: colors.faint, marginTop: 2 },

  loadMore: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 14, marginTop: spacing.sm },
  loadMoreText: { fontSize: 13, fontWeight: "700", color: colors.primary },
});
