// Riwayat transaksi rekening utama, dengan pagination "muat lagi".
import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from "react-native";
import { api } from "../lib/api";
import { Account, Txn, Page } from "../lib/types";
import { formatMoney } from "../lib/money";
import { formatDateTime } from "../lib/format";
import { colors, spacing } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Row, Divider, EmptyState, ErrorBox, Pill } from "../components/ui";

const SIZE = 15;

export default function TransactionsScreen() {
  const [account, setAccount] = useState<Account | null>(null);
  const [items, setItems] = useState<Txn[]>([]);
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => {
        const primary = accs.find((a) => (a.category ?? "MAIN") === "MAIN") ?? accs[0];
        setAccount(primary ?? null);
      })
      .catch((e) => setErr(e.message));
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
        const totalPages = res.totalPages ?? 1;
        setLast(p + 1 >= totalPages);
      } catch (e: any) {
        setErr(e.message);
      } finally {
        setLoading(false);
      }
    },
    [account]
  );

  useEffect(() => {
    if (account) fetchPage(0);
  }, [account, fetchPage]);

  const currency = account?.currency ?? "IDR";

  return (
    <View style={styles.container}>
      <AppHeader title="Riwayat transaksi" subtitle={account ? account.accountNumber : undefined} />
      {err ? <View style={styles.pad}><ErrorBox message={err} /></View> : null}
      <FlatList
        data={items}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <Divider />}
        onEndReachedThreshold={0.4}
        onEndReached={() => { if (!loading && !last) fetchPage(page + 1); }}
        ListEmptyComponent={
          !loading ? <EmptyState icon="time-outline" text="Belum ada transaksi." /> : null
        }
        ListFooterComponent={
          loading ? <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} /> : null
        }
        renderItem={({ item: t }) => {
          const isCredit = /TOPUP|CREDIT|IN$|RECEIVE|DEPOSIT/i.test(t.type);
          return (
            <Row
              icon={isCredit ? "arrow-down" : "arrow-up"}
              iconBg={isCredit ? colors.successSoft : colors.primarySoft}
              iconColor={isCredit ? colors.success : colors.primary}
              title={t.description || t.type}
              subtitle={formatDateTime(t.createdAt)}
              right={
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[styles.amount, { color: isCredit ? colors.success : colors.ink }]}>
                    {isCredit ? "+" : "-"}{formatMoney(t.amount, currency)}
                  </Text>
                  {t.categoryLabel ? <Text style={styles.cat}>{t.categoryLabel}</Text> : null}
                </View>
              }
            />
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  pad: { paddingHorizontal: spacing.lg },
  list: { paddingHorizontal: spacing.lg, paddingBottom: 40 },
  amount: { fontSize: 14.5, fontWeight: "700" },
  cat: { fontSize: 11, color: colors.muted, marginTop: 2 },
});
