// Bayar tagihan (PLN, Pulsa, BPJS, dll) — multi-step screen (match prototype):
// 0) grid biller 2-kolom + "Tagihan tersimpan",
// 1) header biller + ID pelanggan + Cek → kartu inquiry orange + Bayar,
// 2) sukses (Pop + Ripple hijau). Backend inquiry/pay dipertahankan.
import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { api } from "../lib/api";
import { Biller, BillInquiry, BillPayment } from "../lib/types";
import { formatMoney } from "../lib/money";
import { formatDate } from "../lib/format";
import { colors, spacing } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Button, ErrorBox, EmptyState, Pill } from "../components/ui";
import { FadeSlideIn, Pop, Ripple } from "../components/anim";
import { Ionicons } from "@expo/vector-icons";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];
type BillerStyle = { icon: IoniconName; bg: string; fg: string };
const BILLER_STYLE: Record<string, BillerStyle> = {
  PLN: { icon: "flash", bg: "#FEF3C7", fg: "#D97706" },
  PULSA: { icon: "phone-portrait", bg: "#E9F6EC", fg: "#16A34A" },
  BPJS: { icon: "medkit", bg: "#FDECEA", fg: "#DE3B2B" },
  INTERNET: { icon: "wifi", bg: "#E6F5F3", fg: "#0FA8A0" },
  PDAM: { icon: "water", bg: "#EAF1FE", fg: "#3B82F6" },
  EDUCATION: { icon: "school", bg: "#F0EDFC", fg: "#7C5CF6" },
};
const fallbackStyle: BillerStyle = { icon: "receipt", bg: colors.surfaceSoft, fg: colors.muted2 };
const styleOf = (key: string) => BILLER_STYLE[key] ?? fallbackStyle;

export default function TagihanScreen() {
  const router = useRouter();
  const [billers, setBillers] = useState<Biller[]>([]);
  const [history, setHistory] = useState<BillPayment[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [sel, setSel] = useState<Biller | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [idFocus, setIdFocus] = useState(false);
  const [inquiry, setInquiry] = useState<BillInquiry | null>(null);
  const [checking, setChecking] = useState(false);
  const [paying, setPaying] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const loadHistory = useCallback(() => {
    api<BillPayment[]>("GET", "/api/bills/me").then(setHistory).catch(() => setHistory([]));
  }, []);

  useEffect(() => {
    api<Biller[]>("GET", "/api/bills/billers").then(setBillers).catch((e) => setErr(e.message));
    loadHistory();
  }, [loadHistory]);

  function openBiller(b: Biller) {
    setSel(b);
    setCustomerId("");
    setInquiry(null);
    setFormErr(null);
    setDone(false);
  }

  function backToGrid() {
    setSel(null);
    setInquiry(null);
    setDone(false);
    setFormErr(null);
  }

  // Header back: kalau sedang di sub-step → balik ke grid; kalau di grid → keluar layar.
  const onHeaderBack = () => {
    if (sel || done) backToGrid();
    else if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  async function check() {
    if (!sel || !customerId.trim()) return;
    setChecking(true);
    setFormErr(null);
    try {
      const res = await api<BillInquiry>("POST", "/api/bills/inquiry", { biller: sel.key, customerId: customerId.trim() });
      setInquiry(res);
    } catch (e: any) {
      setFormErr(e.message);
    } finally {
      setChecking(false);
    }
  }

  async function pay() {
    if (!sel) return;
    setPaying(true);
    setFormErr(null);
    try {
      await api("POST", "/api/bills/pay", { biller: sel.key, customerId: customerId.trim() });
      setDone(true);
      loadHistory();
    } catch (e: any) {
      setFormErr(e.message);
    } finally {
      setPaying(false);
    }
  }

  const selStyle = sel ? styleOf(sel.key) : fallbackStyle;

  return (
    <View style={styles.container}>
      <AppHeader title="Bayar Tagihan" onBack={onHeaderBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {err ? <ErrorBox message={err} /> : null}

        {/* Step 0: grid biller + tagihan tersimpan */}
        {!sel && !done ? (
          <FadeSlideIn key="g0">
            <View style={styles.grid}>
              {billers.map((b) => {
                const st = styleOf(b.key);
                return (
                  <Pressable key={b.key} style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]} onPress={() => openBiller(b)}>
                    <View style={[styles.tileIcon, { backgroundColor: st.bg }]}>
                      <Ionicons name={st.icon} size={20} color={st.fg} />
                    </View>
                    <Text style={styles.tileName} numberOfLines={1}>{b.label}</Text>
                    <Text style={styles.tileSub} numberOfLines={1}>{b.sub}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.savedTitle}>Tagihan tersimpan</Text>
            {history === null ? (
              <View style={styles.savedCard}><EmptyState text="Memuat…" /></View>
            ) : history.length === 0 ? (
              <View style={styles.savedCard}><EmptyState icon="receipt-outline" text="Belum ada tagihan tersimpan." /></View>
            ) : (
              <View style={styles.savedCard}>
                {history.slice(0, 6).map((h, i) => {
                  const st = styleOf(h.biller);
                  return (
                    <View key={h.id} style={[styles.savedRow, i > 0 && styles.savedRowBorder]}>
                      <View style={[styles.savedIcon, { backgroundColor: st.bg }]}>
                        <Ionicons name={st.icon} size={18} color={st.fg} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.savedName} numberOfLines={1}>{h.billerLabel}</Text>
                        <Text style={styles.savedSub} numberOfLines={1}>{h.customerId} · {h.period || formatDate(h.createdAt)}</Text>
                      </View>
                      <Pill label="Lunas" tone="success" />
                    </View>
                  );
                })}
              </View>
            )}
          </FadeSlideIn>
        ) : null}

        {/* Step 1: inquiry */}
        {sel && !done ? (
          <FadeSlideIn key="g1" style={{ flex: 1 }}>
            {/* Header biller terpilih */}
            <View style={styles.selHeader}>
              <View style={[styles.selIcon, { backgroundColor: selStyle.bg }]}>
                <Ionicons name={selStyle.icon} size={21} color={selStyle.fg} />
              </View>
              <View>
                <Text style={styles.selName}>{sel.label}</Text>
                <Text style={styles.selSub}>{sel.sub}</Text>
              </View>
            </View>

            {/* ID pelanggan + Cek */}
            <Text style={styles.fieldLabel}>{sel.idLabel}</Text>
            <View style={styles.idRow}>
              <TextInput
                value={customerId}
                onChangeText={setCustomerId}
                onFocus={() => setIdFocus(true)}
                onBlur={() => setIdFocus(false)}
                keyboardType="number-pad"
                placeholder="Masukkan nomor"
                placeholderTextColor={colors.faint}
                style={[styles.idInput, idFocus && styles.idInputFocus]}
              />
              <Pressable
                onPress={check}
                disabled={!customerId.trim() || checking}
                style={({ pressed }) => [styles.cekBtn, (!customerId.trim() || checking) && styles.cekBtnDisabled, pressed && styles.cekBtnPressed]}
              >
                {checking ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.cekBtnText}>Cek</Text>}
              </Pressable>
            </View>

            {formErr ? <ErrorBox message={formErr} /> : null}

            {/* Kartu inquiry orange */}
            {inquiry ? (
              <View style={styles.inqCard}>
                <InqRow label="Nama Pelanggan" value={inquiry.customerName} />
                <InqRow label="Periode" value={inquiry.period} />
                <View style={styles.inqTotalRow}>
                  <Text style={styles.inqLabel}>Total Tagihan</Text>
                  <Text style={styles.inqTotal}>{formatMoney(inquiry.amount, "IDR")}</Text>
                </View>
              </View>
            ) : null}

            <View style={{ flex: 1 }} />
            {inquiry ? (
              <Button title={`Bayar ${formatMoney(inquiry.amount, "IDR")}`} onPress={pay} loading={paying} style={{ marginTop: spacing.md }} />
            ) : null}
          </FadeSlideIn>
        ) : null}

        {/* Step 2: sukses */}
        {done ? (
          <FadeSlideIn key="g2" style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <View style={styles.successIconWrap}>
              <Ripple size={84} color="#16A34A" />
              <Pop style={styles.successIcon}>
                <Ionicons name="checkmark" size={44} color="#16A34A" />
              </Pop>
            </View>
            <Text style={styles.successTitle}>Tagihan Lunas!</Text>
            <Text style={styles.successTo}>{sel?.label}{inquiry?.period ? ` · ${inquiry.period}` : ""}</Text>
            {inquiry ? <Text style={styles.successAmount}>{formatMoney(inquiry.amount, "IDR")}</Text> : null}

            <Pressable style={styles.darkBtn} onPress={() => router.replace("/")}>
              <Text style={styles.darkBtnText}>Selesai</Text>
            </Pressable>
            <Button title="Bayar tagihan lain" variant="ghost" onPress={backToGrid} />
          </FadeSlideIn>
        ) : null}
      </ScrollView>
    </View>
  );
}

function InqRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.inqRow}>
      <Text style={styles.inqLabel}>{label}</Text>
      <Text style={styles.inqValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 40, flexGrow: 1 },

  /* grid biller */
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: spacing.sm },
  tile: {
    flexGrow: 1, flexBasis: "47%", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 15, padding: 14, gap: 9,
  },
  tilePressed: { borderColor: "#F9B98A", backgroundColor: "#FDFAF5", opacity: 0.92 },
  tileIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  tileName: { fontSize: 12.5, fontWeight: "700", color: colors.ink },
  tileSub: { fontSize: 10.5, color: colors.muted, marginTop: 1 },

  savedTitle: { fontSize: 12.5, fontWeight: "700", color: colors.muted2, marginVertical: spacing.md },
  savedCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 15, paddingHorizontal: 14 },
  savedRow: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 11 },
  savedRowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  savedIcon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  savedName: { fontSize: 12.5, fontWeight: "700", color: colors.ink },
  savedSub: { fontSize: 10.5, color: colors.muted, marginTop: 1 },

  /* step 1 */
  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.muted2, marginBottom: 7 },
  selHeader: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 16 },
  selIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  selName: { fontSize: 15, fontWeight: "800", color: colors.ink },
  selSub: { fontSize: 11, color: colors.muted, marginTop: 1 },

  idRow: { flexDirection: "row", gap: 8 },
  idInput: {
    flex: 1, height: 48, borderWidth: 1.5, borderColor: colors.borderInput, borderRadius: 12,
    paddingHorizontal: 14, fontSize: 15, color: colors.ink, backgroundColor: colors.surface, fontVariant: ["tabular-nums"],
  },
  idInputFocus: { borderColor: colors.primary },
  cekBtn: {
    height: 48, paddingHorizontal: 18, borderRadius: 12, backgroundColor: colors.ink,
    alignItems: "center", justifyContent: "center",
  },
  cekBtnDisabled: { opacity: 0.5 },
  cekBtnPressed: { opacity: 0.85 },
  cekBtnText: { color: "#fff", fontWeight: "700", fontSize: 13 },

  inqCard: {
    borderWidth: 1, borderColor: "#F9CFA8", backgroundColor: "#FEF0E3", borderRadius: 14, padding: 14, marginTop: 14,
  },
  inqRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  inqLabel: { color: "#8C6A45", fontSize: 11.5 },
  inqValue: { fontWeight: "600", fontSize: 11.5, color: colors.ink, flexShrink: 1, textAlign: "right" },
  inqTotalRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "baseline",
    borderTopWidth: 1, borderTopColor: "#F0CFA5", borderStyle: "dashed", marginTop: 6, paddingTop: 8, paddingBottom: 2,
  },
  inqTotal: { fontWeight: "800", fontSize: 17, color: colors.ink, fontVariant: ["tabular-nums"] },

  /* step 2 sukses */
  successIconWrap: { width: 84, height: 84, position: "relative", alignItems: "center", justifyContent: "center" },
  successIcon: { width: 84, height: 84, borderRadius: 42, backgroundColor: "#E9F6EC", alignItems: "center", justifyContent: "center" },
  successTitle: { fontSize: 19, fontWeight: "800", color: colors.ink, marginTop: 16 },
  successTo: { fontSize: 12, color: colors.muted, marginTop: 3, textAlign: "center" },
  successAmount: { fontSize: 27, fontWeight: "800", color: colors.ink, marginTop: 10, letterSpacing: -0.6, fontVariant: ["tabular-nums"] },

  darkBtn: {
    height: 46, alignSelf: "stretch", borderRadius: 13, backgroundColor: colors.ink,
    alignItems: "center", justifyContent: "center", marginTop: 22,
  },
  darkBtnText: { color: "#fff", fontWeight: "700", fontSize: 13.5 },
});
