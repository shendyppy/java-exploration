// Bayar tagihan (PLN, Pulsa, BPJS, dll). Pilih biller → input ID pelanggan →
// inquiry tagihan → bayar. Plus riwayat pembayaran.
import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { api } from "../lib/api";
import { Biller, BillInquiry, BillPayment } from "../lib/types";
import { formatMoney } from "../lib/money";
import { formatDate } from "../lib/format";
import { colors, spacing, radius } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Card, Button, Field, ErrorBox, EmptyState, SectionHeader, Divider, Row } from "../components/ui";
import { Sheet } from "../components/sheet";
import { Ionicons } from "@expo/vector-icons";

const BILLER_ICON: Record<string, React.ComponentProps<typeof Ionicons>["name"]> = {
  PLN: "flash",
  PULSA: "phone-portrait",
  BPJS: "medkit",
  INTERNET: "wifi",
  PDAM: "water",
  EDUCATION: "school",
};

export default function TagihanScreen() {
  const [billers, setBillers] = useState<Biller[]>([]);
  const [history, setHistory] = useState<BillPayment[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [sel, setSel] = useState<Biller | null>(null);
  const [customerId, setCustomerId] = useState("");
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

  return (
    <View style={styles.container}>
      <AppHeader title="Bayar tagihan" subtitle="Listrik, pulsa, BPJS, dll" />
      <View style={styles.pad}>
        {err ? <ErrorBox message={err} /> : null}

        <View style={styles.grid}>
          {billers.map((b) => (
            <Pressable key={b.key} style={styles.tile} onPress={() => openBiller(b)}>
              <View style={styles.tileIcon}>
                <Ionicons name={BILLER_ICON[b.key] ?? "receipt"} size={24} color={colors.primary} />
              </View>
              <Text style={styles.tileLabel} numberOfLines={1}>{b.label}</Text>
            </Pressable>
          ))}
        </View>

        <SectionHeader title="Riwayat pembayaran" />
      </View>

      <View style={styles.pad}>
        {history === null ? (
          <Card soft><EmptyState text="Memuat…" /></Card>
        ) : history.length === 0 ? (
          <Card soft><EmptyState icon="receipt-outline" text="Belum ada pembayaran." /></Card>
        ) : (
          <Card>
            {history.map((h, i) => (
              <View key={h.id}>
                {i > 0 ? <Divider /> : null}
                <Row
                  icon={BILLER_ICON[h.biller] ?? "receipt"}
                  title={h.billerLabel}
                  subtitle={`${h.customerId} · ${formatDate(h.createdAt)}`}
                  right={<Text style={styles.histAmount}>{formatMoney(h.amount, "IDR")}</Text>}
                />
              </View>
            ))}
          </Card>
        )}
      </View>

      <Sheet visible={!!sel} onClose={() => setSel(null)} title={sel?.label ?? "Tagihan"}>
        {done ? (
          <View style={{ alignItems: "center", paddingVertical: spacing.md }}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark" size={36} color={colors.white} />
            </View>
            <Text style={styles.successTitle}>Pembayaran berhasil</Text>
            {inquiry ? <Text style={styles.successSub}>{inquiry.billerLabel} · {formatMoney(inquiry.amount, "IDR")}</Text> : null}
            <Button title="Selesai" onPress={() => setSel(null)} style={{ alignSelf: "stretch", marginTop: spacing.lg }} />
          </View>
        ) : (
          <>
            <Field
              label={sel?.idLabel ?? "ID Pelanggan"}
              value={customerId}
              onChangeText={setCustomerId}
              keyboardType="number-pad"
              placeholder="Masukkan nomor"
            />
            {inquiry ? (
              <View style={styles.inqBox}>
                <InqRow label="Nama" value={inquiry.customerName} />
                <InqRow label="Periode" value={inquiry.period} />
                <InqRow label="Tagihan" value={formatMoney(inquiry.amount, "IDR")} />
              </View>
            ) : null}
            {formErr ? <ErrorBox message={formErr} /> : null}
            {inquiry ? (
              <Button title={`Bayar ${formatMoney(inquiry.amount, "IDR")}`} onPress={pay} loading={paying} />
            ) : (
              <Button title="Cek tagihan" onPress={check} loading={checking} disabled={!customerId.trim()} />
            )}
          </>
        )}
      </Sheet>
    </View>
  );
}

function InqRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.inqRow}>
      <Text style={styles.inqLabel}>{label}</Text>
      <Text style={styles.inqValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  pad: { paddingHorizontal: spacing.lg },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginBottom: spacing.sm },
  tile: { width: "30%", alignItems: "center", gap: 6, paddingVertical: spacing.sm },
  tileIcon: { width: 56, height: 56, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  tileLabel: { fontSize: 12, color: colors.muted2, fontWeight: "600", textAlign: "center" },

  histAmount: { fontSize: 14, fontWeight: "700", color: colors.ink },

  inqBox: { backgroundColor: colors.surfaceSoft, borderRadius: radius.md, padding: spacing.md, gap: 8, marginBottom: spacing.lg },
  inqRow: { flexDirection: "row", justifyContent: "space-between" },
  inqLabel: { fontSize: 13, color: colors.muted },
  inqValue: { fontSize: 13.5, fontWeight: "600", color: colors.ink },

  successIcon: { width: 64, height: 64, borderRadius: 999, backgroundColor: colors.success, alignItems: "center", justifyContent: "center" },
  successTitle: { fontSize: 17, fontWeight: "800", color: colors.ink, marginTop: spacing.md },
  successSub: { fontSize: 13.5, color: colors.muted, marginTop: 2 },
});
