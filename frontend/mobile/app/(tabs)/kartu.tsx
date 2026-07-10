// Tab Kartu. Visual kartu (gradient), reveal nomor/CVV, bekukan kartu, dan
// atur limit harian.
import { useCallback, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { api } from "../../lib/api";
import { CardT, CardReveal } from "../../lib/types";
import { formatMoney, sanitizeAmountInput } from "../../lib/money";
import { colors, spacing, radius } from "../../lib/theme";
import { Screen, Card, Button, Field, ErrorBox, EmptyState, Pill, Icon } from "../../components/ui";
import { Sheet } from "../../components/sheet";
import { Ionicons } from "@expo/vector-icons";

export default function KartuScreen() {
  const [cards, setCards] = useState<CardT[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [reveal, setReveal] = useState<Record<number, CardReveal>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  // Limit sheet
  const [limitCard, setLimitCard] = useState<CardT | null>(null);
  const [limitVal, setLimitVal] = useState("");
  const [savingLimit, setSavingLimit] = useState(false);
  const [limitErr, setLimitErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    try {
      setCards(await api<CardT[]>("GET", "/api/cards/me"));
    } catch (e: any) {
      setErr(e.message);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  async function toggleReveal(card: CardT) {
    if (reveal[card.id]) {
      setReveal((r) => { const n = { ...r }; delete n[card.id]; return n; });
      return;
    }
    try {
      const rv = await api<CardReveal>("GET", `/api/cards/${card.id}/reveal`);
      setReveal((r) => ({ ...r, [card.id]: rv }));
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function toggleFreeze(card: CardT) {
    const frozen = card.status === "BLOCKED";
    setBusyId(card.id);
    try {
      const updated = await api<CardT>("PATCH", `/api/cards/${card.id}/status`, { blocked: !frozen });
      setCards((cs) => (cs ?? []).map((c) => (c.id === updated.id ? updated : c)));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusyId(null);
    }
  }

  function openLimit(card: CardT) {
    setLimitCard(card);
    setLimitVal(card.dailyLimit ? String(parseInt(card.dailyLimit, 10)) : "");
    setLimitErr(null);
  }

  async function saveLimit() {
    if (!limitCard) return;
    const val = parseInt(limitVal.replace(/\D/g, "") || "0", 10);
    if (val < 1) { setLimitErr("Limit minimal Rp 1"); return; }
    setSavingLimit(true);
    setLimitErr(null);
    try {
      const updated = await api<CardT>("PATCH", `/api/cards/${limitCard.id}/limit`, { dailyLimit: val });
      setCards((cs) => (cs ?? []).map((c) => (c.id === updated.id ? updated : c)));
      setLimitCard(null);
    } catch (e: any) {
      setLimitErr(e.message);
    } finally {
      setSavingLimit(false);
    }
  }

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <Text style={styles.h1}>Kartu saya</Text>
      {err ? <ErrorBox message={err} /> : null}

      {cards === null ? (
        <Card soft><EmptyState text="Memuat…" /></Card>
      ) : cards.length === 0 ? (
        <Card soft><EmptyState icon="card-outline" text="Belum ada kartu terbit." /></Card>
      ) : (
        cards.map((card) => {
          const frozen = card.status === "BLOCKED";
          const rv = reveal[card.id];
          return (
            <View key={card.id} style={{ marginBottom: spacing.xl }}>
              <LinearGradient
                colors={frozen ? ["#8a8a8a", "#5c5c5c"] : [colors.heroFrom, colors.heroMid, colors.heroTo]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.cardVisual}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.cardProduct}>{card.productName}</Text>
                  <Ionicons name="wifi" size={20} color="rgba(255,255,255,0.9)" style={{ transform: [{ rotate: "90deg" }] }} />
                </View>
                <Text style={styles.cardNumber}>{rv ? rv.number : card.maskedNumber}</Text>
                <View style={styles.cardBottom}>
                  <View>
                    <Text style={styles.cardMetaLabel}>Pemegang</Text>
                    <Text style={styles.cardMetaValue}>{card.holderName}</Text>
                  </View>
                  <View>
                    <Text style={styles.cardMetaLabel}>Exp</Text>
                    <Text style={styles.cardMetaValue}>{card.expiry}</Text>
                  </View>
                  <View>
                    <Text style={styles.cardMetaLabel}>CVV</Text>
                    <Text style={styles.cardMetaValue}>{rv ? rv.cvv : "•••"}</Text>
                  </View>
                  <Text style={styles.cardNetwork}>{card.network}</Text>
                </View>
              </LinearGradient>

              <View style={styles.cardMetaRow}>
                <Pill label={frozen ? "Dibekukan" : "Aktif"} tone={frozen ? "danger" : "success"} />
                {card.dailyLimit ? (
                  <Text style={styles.limitText}>Limit/hari: {formatMoney(card.dailyLimit, "IDR")}</Text>
                ) : null}
              </View>

              <View style={styles.cardActions}>
                <Button
                  title={rv ? "Sembunyikan" : "Lihat nomor"}
                  icon={rv ? "eye-off-outline" : "eye-outline"}
                  variant="outline"
                  onPress={() => toggleReveal(card)}
                  style={{ flex: 1 }}
                />
                <Button
                  title={frozen ? "Aktifkan" : "Bekukan"}
                  icon={frozen ? "lock-open-outline" : "lock-closed-outline"}
                  variant={frozen ? "primary" : "ghost"}
                  loading={busyId === card.id}
                  onPress={() => toggleFreeze(card)}
                  style={{ flex: 1 }}
                />
              </View>
              <Button title="Atur limit harian" icon="options-outline" variant="ghost" onPress={() => openLimit(card)} />
            </View>
          );
        })
      )}

      <Sheet visible={!!limitCard} onClose={() => setLimitCard(null)} title="Limit harian">
        <Field
          label="Limit transaksi per hari"
          value={limitVal}
          onChangeText={(v) => setLimitVal(v.replace(/\D/g, ""))}
          keyboardType="number-pad"
          placeholder="mis. 10000000"
        />
        {limitErr ? <ErrorBox message={limitErr} /> : null}
        <Button title="Simpan limit" onPress={saveLimit} loading={savingLimit} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 26, fontWeight: "800", color: colors.ink, letterSpacing: -0.5, marginTop: spacing.sm, marginBottom: spacing.lg },

  cardVisual: { borderRadius: radius.xl, padding: spacing.xl, height: 200, justifyContent: "space-between" },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardProduct: { color: colors.white, fontSize: 16, fontWeight: "800" },
  cardNumber: { color: colors.white, fontSize: 20, fontWeight: "700", letterSpacing: 2 },
  cardBottom: { flexDirection: "row", alignItems: "flex-end", gap: spacing.lg },
  cardMetaLabel: { color: "rgba(255,255,255,0.7)", fontSize: 10, textTransform: "uppercase" },
  cardMetaValue: { color: colors.white, fontSize: 13, fontWeight: "600", marginTop: 2 },
  cardNetwork: { color: colors.white, fontSize: 16, fontWeight: "800", marginLeft: "auto" },

  cardMetaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.md },
  limitText: { fontSize: 12.5, color: colors.muted2 },

  cardActions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md, marginBottom: spacing.sm },
});
