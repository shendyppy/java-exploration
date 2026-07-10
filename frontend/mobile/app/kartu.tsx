// Layar Kartu (push, dari Beranda "Kartu Saya" & menu Profil). Visual kartu
// gradient gelap, reveal nomor/CVV, bekukan kartu, dan atur limit harian.
import { useCallback, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { api } from "../lib/api";
import { CardT, CardReveal } from "../lib/types";
import { formatMoney } from "../lib/money";
import { colors, spacing, radius } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Screen, Card, Button, MoneyInput, ErrorBox, EmptyState, Pill } from "../components/ui";
import { Sheet } from "../components/sheet";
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
    <View style={styles.container}>
      <AppHeader title="Kartu Saya" />
      <Screen refreshing={refreshing} onRefresh={onRefresh}>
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
                  colors={frozen ? ["#8a8a8a", "#5c5c5c"] : [colors.cardDarkFrom, colors.cardDarkTo]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.cardVisual}
                >
                  <View style={styles.cardGlow} />
                  <View style={styles.cardTop}>
                    <View>
                      <Text style={styles.cardKind}>Kartu Debit Virtual</Text>
                      <Text style={styles.cardProduct}>{card.productName}</Text>
                    </View>
                    <Text style={styles.cardNetwork}>{card.network}</Text>
                  </View>
                  <View style={styles.chip} />
                  <Text style={styles.cardNumber}>{rv ? rv.number : card.maskedNumber}</Text>
                  <View style={styles.cardBottom}>
                    <View>
                      <Text style={styles.cardMetaLabel}>PEMEGANG</Text>
                      <Text style={styles.cardMetaValue}>{card.holderName}</Text>
                    </View>
                    <View>
                      <Text style={styles.cardMetaLabel}>BERLAKU</Text>
                      <Text style={styles.cardMetaValue}>{card.expiry}</Text>
                    </View>
                    <View>
                      <Text style={styles.cardMetaLabel}>CVV</Text>
                      <Text style={styles.cardMetaValue}>{rv ? rv.cvv : "•••"}</Text>
                    </View>
                  </View>
                  {frozen ? (
                    <View style={styles.frozenOverlay}>
                      <Ionicons name="snow" size={34} color={colors.white} />
                      <Text style={styles.frozenText}>KARTU DIBEKUKAN</Text>
                    </View>
                  ) : null}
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
                    icon={frozen ? "lock-open-outline" : "snow-outline"}
                    variant={frozen ? "primary" : "dangerOutline"}
                    loading={busyId === card.id}
                    onPress={() => toggleFreeze(card)}
                    style={{ flex: 1 }}
                  />
                </View>
                <Button title="Atur limit harian" icon="options-outline" variant="outline" onPress={() => openLimit(card)} />
              </View>
            );
          })
        )}

        <View style={styles.note}>
          <Ionicons name="information-circle" size={19} color={colors.primaryDark} />
          <Text style={styles.noteText}>
            Kartu virtual siap dipakai transaksi online. Butuh kartu fisik? Pesan gratis lewat bantuan.
          </Text>
        </View>
      </Screen>

      <Sheet visible={!!limitCard} onClose={() => setLimitCard(null)} title="Limit harian">
        <MoneyInput
          label="Limit transaksi per hari"
          value={limitVal}
          onChangeText={setLimitVal}
          placeholder="0"
          presets={[{ label: "5 juta", value: "5000000" }, { label: "10 juta", value: "10000000" }, { label: "25 juta", value: "25000000" }]}
          onPreset={setLimitVal}
          containerStyle={{ marginBottom: spacing.lg }}
        />
        {limitErr ? <ErrorBox message={limitErr} /> : null}
        <Button title="Simpan limit" onPress={saveLimit} loading={savingLimit} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },

  cardVisual: { borderRadius: radius.xl, padding: spacing.xl, height: 210, justifyContent: "space-between", overflow: "hidden" },
  cardGlow: {
    position: "absolute",
    right: -40,
    top: -40,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(249,115,22,0.35)",
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  cardKind: { color: "rgba(255,255,255,0.6)", fontSize: 11 },
  cardProduct: { color: colors.white, fontSize: 15, fontWeight: "700", marginTop: 2 },
  chip: { width: 42, height: 32, borderRadius: 7, backgroundColor: "#d9b25a" },
  cardNumber: { color: colors.white, fontSize: 18, fontWeight: "600", letterSpacing: 2 },
  cardBottom: { flexDirection: "row", alignItems: "flex-end", gap: spacing.xl },
  cardMetaLabel: { color: "rgba(255,255,255,0.55)", fontSize: 9, letterSpacing: 0.5 },
  cardMetaValue: { color: colors.white, fontSize: 12, fontWeight: "600", marginTop: 2 },
  cardNetwork: { color: colors.white, fontSize: 15, fontWeight: "800", fontStyle: "italic" },

  frozenOverlay: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "rgba(18,16,13,0.55)",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: radius.xl,
  },
  frozenText: { color: colors.white, fontWeight: "800", fontSize: 13, letterSpacing: 2 },

  cardMetaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.md },
  limitText: { fontSize: 12.5, color: colors.muted2 },

  cardActions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md, marginBottom: spacing.sm },

  note: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    padding: 14,
    marginTop: spacing.sm,
  },
  noteText: { flex: 1, fontSize: 11.5, color: colors.muted2, lineHeight: 17 },
});
