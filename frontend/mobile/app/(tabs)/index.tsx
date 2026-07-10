// Beranda / Dashboard. Ringkasan saldo total, aksi cepat, daftar rekening+pocket,
// dan transaksi terbaru. Semua data live dari backend.
import { useCallback, useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { api } from "../../lib/api";
import { Account, CardT, Txn, SpendPoint, Page } from "../../lib/types";
import { accountLabel, accountKind, maskAccount } from "../../lib/account";
import { pickPocketIcon } from "../../lib/pocket-icon";
import { currencyMeta, formatMoneyMinor, toMinorUnits, formatMoney } from "../../lib/money";
import { formatDateTime } from "../../lib/format";
import { colors, spacing, radius } from "../../lib/theme";
import { useSession } from "../../lib/session";
import { useNotifications } from "../../lib/notifications";
import { Screen, Card, SectionHeader, Row, EmptyState, ErrorBox, Icon, Pill, Divider } from "../../components/ui";
import { Hero } from "../../components/brand";
import { Ionicons } from "@expo/vector-icons";

type QuickAction = { label: string; icon: React.ComponentProps<typeof Ionicons>["name"]; route: string };
const ACTIONS: QuickAction[] = [
  { label: "Transfer", icon: "swap-horizontal", route: "/transfer" },
  { label: "QRIS", icon: "qr-code", route: "/qris" },
  { label: "Tagihan", icon: "receipt", route: "/tagihan" },
  { label: "Deposito", icon: "trending-up", route: "/deposito" },
  { label: "Split", icon: "people", route: "/split" },
  { label: "Insights", icon: "pie-chart", route: "/insights" },
];

export default function DashboardScreen() {
  const router = useRouter();
  const { user } = useSession();
  const { unreadCount } = useNotifications();
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [cards, setCards] = useState<CardT[] | null>(null);
  const [recent, setRecent] = useState<Txn[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [hide, setHide] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setErr(null);
    try {
      const [accs, cs] = await Promise.all([
        api<Account[]>("GET", "/api/accounts/me"),
        api<CardT[]>("GET", "/api/cards/me").catch(() => [] as CardT[]),
      ]);
      setAccounts(accs);
      setCards(cs);
      const primary = accs[0]?.accountNumber;
      if (primary) {
        const p = await api<Page<Txn>>("GET", `/api/accounts/${primary}/transactions?page=0&size=4`).catch(
          () => ({ content: [] as Txn[] })
        );
        setRecent(p.content);
      } else {
        setRecent([]);
      }
    } catch (e: any) {
      setErr(e.message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  // Total saldo per-currency (BigInt). Dashboard menampilkan currency utama.
  const totals = useMemo(() => {
    const map = new Map<string, bigint>();
    (accounts ?? []).forEach((a) => {
      const f = currencyMeta(a.currency).fraction;
      map.set(a.currency, (map.get(a.currency) ?? 0n) + toMinorUnits(a.balance, f));
    });
    return map;
  }, [accounts]);

  const mainAccount = accounts?.find((a) => (a.category ?? "MAIN") === "MAIN") ?? accounts?.[0];
  const mainCurrency = mainAccount?.currency ?? "IDR";
  const mainTotal = totals.get(mainCurrency) ?? 0n;
  const pockets = (accounts ?? []).filter((a) => a.category === "POCKET");
  const firstName = user?.fullName?.split(/\s+/)[0] ?? "";

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      {/* Header */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.hello}>Halo,</Text>
          <Text style={styles.name}>{firstName || "Nasabah"} 👋</Text>
        </View>
        <Pressable onPress={() => router.push("/notifications")} hitSlop={8} style={styles.bell}>
          <Ionicons name="notifications-outline" size={22} color={colors.ink} />
          {unreadCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {err ? <ErrorBox message={err} /> : null}

      {/* Balance hero */}
      <Hero style={styles.balanceCard}>
        <View style={styles.balanceTop}>
          <Text style={styles.balanceLabel}>Total saldo</Text>
          <Pressable onPress={() => setHide((h) => !h)} hitSlop={8}>
            <Ionicons name={hide ? "eye-off" : "eye"} size={20} color="rgba(255,255,255,0.9)" />
          </Pressable>
        </View>
        <Text style={styles.balanceValue}>
          {hide ? "•••••••" : formatMoneyMinor(mainTotal, mainCurrency)}
        </Text>
        <View style={styles.balanceBottom}>
          <View>
            <Text style={styles.balanceAccLabel}>{accountLabel(mainAccount ?? {})}</Text>
            <Text style={styles.balanceAccNo}>{maskAccount(mainAccount?.accountNumber ?? "")}</Text>
          </View>
          {cards && cards.length > 0 ? (
            <View style={styles.cardChip}>
              <Ionicons name="card" size={14} color={colors.white} />
              <Text style={styles.cardChipText}>{cards.length} kartu</Text>
            </View>
          ) : null}
        </View>
      </Hero>

      {/* Quick actions */}
      <View style={styles.actionsGrid}>
        {ACTIONS.map((a) => (
          <Pressable key={a.route} style={styles.action} onPress={() => router.push(a.route as any)}>
            <View style={styles.actionIcon}>
              <Ionicons name={a.icon} size={22} color={colors.primary} />
            </View>
            <Text style={styles.actionLabel}>{a.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Pockets */}
      <SectionHeader
        title="Pocket tabungan"
        actionLabel="Lihat semua"
        onAction={() => router.push("/pocket")}
      />
      {pockets.length === 0 ? (
        <Card soft>
          <EmptyState icon="wallet-outline" text="Belum ada pocket. Buat target tabungan pertamamu di tab Pocket." />
        </Card>
      ) : (
        <Card>
          {pockets.slice(0, 3).map((p, i) => {
            const f = currencyMeta(p.currency).fraction;
            const bal = toMinorUnits(p.balance, f);
            const target = p.targetAmount ? toMinorUnits(p.targetAmount, f) : 0n;
            const pct = target > 0n ? Number((bal * 100n) / target) : 0;
            return (
              <View key={p.id}>
                {i > 0 ? <Divider /> : null}
                <Row
                  icon={pickPocketIcon(p.name)}
                  title={accountLabel(p)}
                  subtitle={
                    target > 0n
                      ? `${formatMoneyMinor(bal, p.currency)} / ${formatMoneyMinor(target, p.currency)}`
                      : formatMoneyMinor(bal, p.currency)
                  }
                  right={
                    target > 0n ? (
                      <Pill label={`${Math.min(pct, 100)}%`} tone={pct >= 100 ? "success" : "primary"} />
                    ) : undefined
                  }
                />
              </View>
            );
          })}
        </Card>
      )}

      {/* Recent transactions */}
      <SectionHeader
        title="Transaksi terbaru"
        actionLabel="Riwayat"
        onAction={() => router.push("/transactions")}
      />
      <Card>
        {recent === null ? (
          <EmptyState icon="time-outline" text="Memuat transaksi…" />
        ) : recent.length === 0 ? (
          <EmptyState icon="time-outline" text="Belum ada transaksi." />
        ) : (
          recent.map((t, i) => {
            const isCredit = /TOPUP|DEPOSIT|CREDIT|IN|RECEIVE/i.test(t.type);
            return (
              <View key={t.id}>
                {i > 0 ? <Divider /> : null}
                <Row
                  icon={isCredit ? "arrow-down" : "arrow-up"}
                  iconBg={isCredit ? colors.successSoft : colors.primarySoft}
                  iconColor={isCredit ? colors.success : colors.primary}
                  title={t.description || t.type}
                  subtitle={formatDateTime(t.createdAt)}
                  right={
                    <Text style={[styles.txnAmount, { color: isCredit ? colors.success : colors.ink }]}>
                      {isCredit ? "+" : "-"}
                      {formatMoney(t.amount, mainCurrency)}
                    </Text>
                  }
                />
              </View>
            );
          })
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  hello: { color: colors.muted, fontSize: 14 },
  name: { color: colors.ink, fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  bell: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 6,
    right: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: "800" },

  balanceCard: { padding: spacing.xl, gap: 4 },
  balanceTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  balanceLabel: { color: "rgba(255,255,255,0.9)", fontSize: 13.5, fontWeight: "600" },
  balanceValue: { color: colors.white, fontSize: 32, fontWeight: "800", letterSpacing: -1, marginTop: 4 },
  balanceBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: spacing.lg,
  },
  balanceAccLabel: { color: "rgba(255,255,255,0.85)", fontSize: 12.5 },
  balanceAccNo: { color: colors.white, fontSize: 15, fontWeight: "700", marginTop: 2, letterSpacing: 1 },
  cardChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  cardChipText: { color: colors.white, fontSize: 12, fontWeight: "600" },

  actionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: spacing.xl,
    rowGap: spacing.lg,
  },
  action: { width: "31%", alignItems: "center", gap: 6 },
  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: { fontSize: 12.5, color: colors.muted2, fontWeight: "600" },

  txnAmount: { fontSize: 14.5, fontWeight: "700" },
});
