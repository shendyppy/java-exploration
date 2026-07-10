// Beranda / Dashboard. Sapaan + saldo total (utama + pocket), aksi cepat,
// pintasan Kartu & Insights, pocket (geser), dan transaksi terbaru.
// Semua data live dari backend; tap transaksi → sheet detail.
import { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { api } from "../../lib/api";
import { Account, Txn, Page, MonthlySummary } from "../../lib/types";
import { accountLabel } from "../../lib/account";
import { resolvePocketIcon } from "../../lib/pocket-icon";
import {
  currencyMeta,
  formatMoneyMinor,
  toMinorUnits,
  formatMoney,
  compactIDR,
} from "../../lib/money";
import { txnVisual, isCreditTxn } from "../../lib/txn";
import { colors, spacing, radius, accents, AccentName } from "../../lib/theme";
import { useSession } from "../../lib/session";
import { useNotifications } from "../../lib/notifications";
import { initials } from "../../lib/format";
import { Screen, ErrorBox, EmptyState } from "../../components/ui";
import { Hero } from "../../components/brand";
import { TxnSheet } from "../../components/txn-sheet";
import { PressableScale, FillBar } from "../../components/anim";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];
type QuickAction = {
  label: string;
  icon: IoniconName;
  accent: AccentName;
  route: string;
};
const ACTIONS: QuickAction[] = [
  {
    label: "Transfer",
    icon: "swap-horizontal",
    accent: "orange",
    route: "/transfer",
  },
  { label: "Tagihan", icon: "receipt", accent: "amber", route: "/tagihan" },
  { label: "Split Bill", icon: "people", accent: "blue", route: "/split" },
  {
    label: "Deposito",
    icon: "trending-up",
    accent: "green",
    route: "/deposito",
  },
];

// Sapaan sesuai waktu lokal. Bucket dini hari (00:00–04:59) ikut "malam" supaya
// lewat tengah malam tidak salah menyapa "pagi".
function greeting(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return "Selamat pagi,";
  if (h >= 11 && h < 15) return "Selamat siang,";
  if (h >= 15 && h < 18) return "Selamat sore,";
  return "Selamat malam,";
}

export default function DashboardScreen() {
  const router = useRouter();
  const { user } = useSession();
  const { unreadCount } = useNotifications();
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [recent, setRecent] = useState<Txn[] | null>(null);
  const [spendThisMonth, setSpendThisMonth] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [hide, setHide] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<Txn | null>(null);
  const [activePocket, setActivePocket] = useState(0);

  const load = useCallback(async () => {
    setErr(null);
    try {
      const accs = await api<Account[]>("GET", "/api/accounts/me");
      setAccounts(accs);
      const primary = (
        accs.find((a) => (a.category ?? "MAIN") === "MAIN") ?? accs[0]
      )?.accountNumber;
      if (primary) {
        const p = await api<Page<Txn>>(
          `GET`,
          `/api/accounts/${primary}/transactions?page=0&size=5`,
        ).catch(() => ({ content: [] as Txn[] }));
        setRecent(p.content);
        api<MonthlySummary>("GET", `/api/accounts/${primary}/summary`)
          .then((s) => setSpendThisMonth(s.totalOut))
          .catch(() => setSpendThisMonth(null));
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
    }, [load]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const mainAccount =
    accounts?.find((a) => (a.category ?? "MAIN") === "MAIN") ?? accounts?.[0];
  const mainCurrency = mainAccount?.currency ?? "IDR";
  const pockets = useMemo(
    () => (accounts ?? []).filter((a) => a.category === "POCKET"),
    [accounts],
  );

  // Sinkronisasi dot aktif dengan posisi scroll carousel pocket (issue #3).
  // Dot aktif dihitung dari PROGRES scroll (0..1) terhadap offset maksimum, bukan
  // dari x/stride. Ini penting: kartu terakhir muat sebagian di layar, jadi offset
  // maksimum < (n-1)*stride — pakai x/stride bikin dot terakhir tak pernah aktif.
  const onPocketScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      const n = pockets.length;
      if (n <= 1) return;
      const maxOffset = contentSize.width - layoutMeasurement.width;
      const progress = maxOffset > 0 ? contentOffset.x / maxOffset : 0;
      const idx = Math.round(Math.max(0, Math.min(1, progress)) * (n - 1));
      setActivePocket((cur) => (cur === idx ? cur : idx));
    },
    [pockets.length],
  );

  const { totalMinor, mainMinor, pocketMinor } = useMemo(() => {
    const f = currencyMeta(mainCurrency).fraction;
    const mainM = mainAccount ? toMinorUnits(mainAccount.balance, f) : 0n;
    const pocketM = pockets.reduce<bigint>(
      (acc, p) =>
        acc + toMinorUnits(p.balance, currencyMeta(p.currency).fraction),
      0n,
    );
    return {
      totalMinor: mainM + pocketM,
      mainMinor: mainM,
      pocketMinor: pocketM,
    };
  }, [mainAccount, mainCurrency, pockets]);

  const firstName = user?.fullName?.split(/\s+/)[0] ?? "";
  const money = (m: bigint) =>
    hide ? "Rp ••••••" : formatMoneyMinor(m, mainCurrency);

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      {/* Header */}
      <View style={styles.topBar}>
        <LinearGradient
          colors={[colors.heroFrom, colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.avatar}
        >
          <Text style={styles.avatarText}>{initials(user?.fullName)}</Text>
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello}>{greeting()}</Text>
          <Text style={styles.name} numberOfLines={1}>
            {firstName || "Nasabah"}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/notifications")}
          hitSlop={8}
          style={styles.bell}
        >
          <Ionicons
            name="notifications-outline"
            size={21}
            color={colors.muted2}
          />
          {unreadCount > 0 ? <View style={styles.badge} /> : null}
        </Pressable>
      </View>

      {err ? <ErrorBox message={err} /> : null}

      {/* Balance hero */}
      <Hero style={styles.balanceCard}>
        <View style={styles.balanceGlow} />
        <View style={styles.balanceTop}>
          <Text style={styles.balanceLabel}>Total saldo kamu</Text>
          <Pressable
            onPress={() => setHide((h) => !h)}
            hitSlop={8}
            style={styles.eyeBtn}
          >
            <Ionicons
              name={hide ? "eye-off" : "eye"}
              size={18}
              color={colors.white}
            />
          </Pressable>
        </View>
        <Text style={styles.balanceValue}>
          {hide ? "Rp ••••••••" : formatMoneyMinor(totalMinor, mainCurrency)}
        </Text>
        <View style={styles.balanceSubRow}>
          <View style={styles.balanceSub}>
            <Text style={styles.balanceSubLabel}>Saldo Utama</Text>
            <Text style={styles.balanceSubValue} numberOfLines={1}>
              {money(mainMinor)}
            </Text>
          </View>
          <Pressable
            style={styles.balanceSub}
            onPress={() => router.push("/pocket")}
          >
            <Text style={styles.balanceSubLabel}>
              Di {pockets.length} Pocket
            </Text>
            <Text style={styles.balanceSubValue} numberOfLines={1}>
              {money(pocketMinor)}
            </Text>
          </Pressable>
        </View>
      </Hero>

      {/* Quick actions */}
      <View style={styles.actionsCard}>
        {ACTIONS.map((a) => (
          <PressableScale
            key={a.route}
            scaleTo={0.92}
            style={styles.action}
            onPress={() => router.push(a.route as any)}
          >
            <View
              style={[
                styles.actionIcon,
                { backgroundColor: accents[a.accent].bg },
              ]}
            >
              <Ionicons name={a.icon} size={22} color={accents[a.accent].fg} />
            </View>
            <Text style={styles.actionLabel}>{a.label}</Text>
          </PressableScale>
        ))}
      </View>

      {/* Pockets */}
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Pocket kamu</Text>
        <Pressable onPress={() => router.push("/pocket")} hitSlop={8}>
          <Text style={styles.sectionAction}>Lihat semua</Text>
        </Pressable>
      </View>
      {pockets.length === 0 ? (
        <View style={styles.emptyCard}>
          <EmptyState
            icon="wallet-outline"
            text="Belum ada pocket. Buat target tabungan pertamamu di tab Pocket."
          />
        </View>
      ) : (
        <>
          {pockets.length > 1 ? (
            <View style={styles.swipeHint}>
              <Ionicons name="swap-horizontal" size={13} color={colors.faint} />
              <Text style={styles.swipeHintText}>
                Geser untuk lihat pocket lainnya
              </Text>
            </View>
          ) : null}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pocketScroll}
            onScroll={onPocketScroll}
            scrollEventThrottle={16}
          >
            {pockets.map((p) => {
              const f = currencyMeta(p.currency).fraction;
              const bal = toMinorUnits(p.balance, f);
              const target = p.targetAmount
                ? toMinorUnits(p.targetAmount, f)
                : 0n;
              const pct =
                target > 0n ? Math.min(Number((bal * 100n) / target), 100) : 0;
              return (
                <PressableScale
                  key={p.id}
                  scaleTo={0.97}
                  style={styles.pocketCard}
                  onPress={() => router.push("/pocket")}
                >
                  <View style={styles.pocketCardTop}>
                    <View
                      style={[
                        styles.pocketIcon,
                        { backgroundColor: accents.orange.bg },
                      ]}
                    >
                      <Ionicons
                        name={resolvePocketIcon(p)}
                        size={18}
                        color={accents.orange.fg}
                      />
                    </View>
                    <Text style={styles.pocketName} numberOfLines={1}>
                      {accountLabel(p)}
                    </Text>
                  </View>
                  <Text style={styles.pocketBal} numberOfLines={1}>
                    {money(bal)}
                  </Text>
                  <FillBar
                    pct={target > 0n ? pct : 100}
                    height={6}
                    style={{ marginTop: 8 }}
                  />
                  <Text style={styles.pocketMeta}>
                    {target > 0n
                      ? `${pct}% dari ${formatMoneyMinor(target, p.currency)}`
                      : "Tanpa target"}
                  </Text>
                </PressableScale>
              );
            })}
          </ScrollView>
          {pockets.length > 1 ? (
            <View style={styles.dots}>
              {pockets.map((p, i) => (
                <View
                  key={p.id}
                  style={[styles.dot, i === activePocket && styles.dotActive]}
                />
              ))}
            </View>
          ) : null}
        </>
      )}

      {/* Recent transactions */}
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Transaksi terakhir</Text>
        <Pressable onPress={() => router.push("/riwayat")} hitSlop={8}>
          <Text style={styles.sectionAction}>Semua</Text>
        </Pressable>
      </View>
      <View style={styles.card}>
        {recent === null ? (
          <EmptyState icon="time-outline" text="Memuat transaksi…" />
        ) : recent.length === 0 ? (
          <EmptyState icon="time-outline" text="Belum ada transaksi." />
        ) : (
          recent.map((t, i) => {
            const v = txnVisual(t);
            const credit = isCreditTxn(t);
            return (
              <PressableScale
                key={t.id}
                scaleTo={0.98}
                onPress={() => setSelected(t)}
                style={[styles.row, i > 0 && styles.rowBorder]}
              >
                <View style={[styles.rowIcon, { backgroundColor: v.bg }]}>
                  <Ionicons name={v.icon} size={19} color={v.fg} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {t.description || t.type}
                  </Text>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    {t.counterpartyAccount || t.categoryLabel || t.type}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.rowAmount,
                    { color: credit ? colors.success : colors.ink },
                  ]}
                >
                  {credit ? "+ " : "- "}
                  {formatMoney(t.amount, mainCurrency)}
                </Text>
              </PressableScale>
            );
          })
        )}
      </View>

      <TxnSheet
        txn={selected}
        currency={mainCurrency}
        onClose={() => setSelected(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.white, fontSize: 15, fontWeight: "700" },
  hello: { color: colors.muted, fontSize: 12 },
  name: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  bell: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.coral,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },

  balanceCard: { padding: spacing.xl, overflow: "hidden" },
  balanceGlow: {
    position: "absolute",
    right: -50,
    top: -50,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  balanceTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  balanceLabel: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 12.5,
    fontWeight: "600",
  },
  eyeBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  balanceValue: {
    color: colors.white,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.9,
    marginTop: 6,
    marginBottom: 14,
  },
  balanceSubRow: { flexDirection: "row", gap: 8 },
  balanceSub: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  balanceSubLabel: { color: "rgba(255,255,255,0.82)", fontSize: 10.5 },
  balanceSubValue: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 1,
  },

  actionsCard: {
    flexDirection: "row",
    marginTop: spacing.lg,
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 10,
  },
  action: {
    flex: 1,
    alignItems: "center",
    gap: 9,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: 14,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: {
    fontSize: 11.5,
    fontWeight: "700",
    color: colors.inkDeep,
    textAlign: "center",
  },

  shortcutRow: { flexDirection: "row", gap: 10, marginTop: spacing.md },
  shortcutTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardShortcut: { borderRadius: 16, padding: 14, overflow: "hidden" },
  cardShortcutGlow: {
    position: "absolute",
    right: -24,
    top: -24,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(249,115,22,0.35)",
  },
  cardShortcutTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.white,
    marginTop: 16,
  },
  cardShortcutSub: {
    fontSize: 11,
    color: "rgba(255,255,255,0.7)",
    fontVariant: ["tabular-nums"],
    marginTop: 1,
  },
  insightShortcut: {
    borderRadius: 16,
    padding: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  insightIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: accents.orange.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  insightTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.ink,
    marginTop: 16,
  },
  insightSub: { fontSize: 11, color: colors.muted, marginTop: 1 },

  swipeHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 8,
  },
  swipeHintText: { fontSize: 10.5, color: colors.faint },

  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.3,
  },
  sectionAction: {
    fontSize: 12.5,
    fontWeight: "700",
    color: colors.primaryHover,
  },

  emptyCard: { backgroundColor: colors.surfaceSoft, borderRadius: radius.lg },

  pocketScroll: { gap: 10, paddingRight: 4 },
  pocketCard: {
    width: 168,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 14,
  },
  pocketCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 10,
  },
  pocketIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  pocketName: { fontSize: 12.5, fontWeight: "700", color: colors.ink, flex: 1 },
  pocketBal: { fontSize: 15, fontWeight: "800", color: colors.ink },
  pocketMeta: { fontSize: 10.5, color: colors.muted, marginTop: 5 },

  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 4,
    marginTop: 8,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.borderInput,
  },
  dotActive: { backgroundColor: colors.primary, width: 14 },

  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontSize: 13, fontWeight: "600", color: colors.ink },
  rowSub: { fontSize: 11.5, color: colors.muted, marginTop: 2 },
  rowAmount: { fontSize: 13, fontWeight: "700" },
});
