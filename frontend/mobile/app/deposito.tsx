// Deposito berjangka. Lihat suku bunga per tenor, simulasi bunga, buka deposito,
// dan daftar deposito aktif.
import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { api } from "../lib/api";
import { Deposit } from "../lib/types";
import { formatMoney } from "../lib/money";
import { formatDate } from "../lib/format";
import { colors, spacing, radius } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Card, Button, Field, ErrorBox, EmptyState, Pill, SectionHeader, Divider } from "../components/ui";
import { Sheet } from "../components/sheet";

const MIN = 1_000_000;

export default function DepositoScreen() {
  const [rates, setRates] = useState<Record<string, string>>({ "3": "4.00", "6": "4.50", "12": "5.25" });
  const [deposits, setDeposits] = useState<Deposit[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [amt, setAmt] = useState("");
  const [tenor, setTenor] = useState(6);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const loadDeposits = useCallback(() => {
    api<Deposit[]>("GET", "/api/deposits/me").then(setDeposits).catch(() => setDeposits([]));
  }, []);

  useEffect(() => {
    api<Record<string, string>>("GET", "/api/deposits/rates")
      .then((r) => { setRates(r); if (!r[String(tenor)]) setTenor(Number(Object.keys(r)[0])); })
      .catch(() => {});
    loadDeposits();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tenors = useMemo(
    () => Object.keys(rates).map(Number).sort((a, b) => a - b),
    [rates]
  );
  const principal = parseInt(amt.replace(/\D/g, "") || "0", 10) || 0;
  const rate = Number(rates[String(tenor)] ?? 0);
  const interest = Math.round((principal * rate) / 100 * (tenor / 12));
  const total = principal + interest;

  async function submit() {
    if (principal < MIN) { setFormErr(`Minimal deposito ${formatMoney(MIN, "IDR")}`); return; }
    setSaving(true);
    setFormErr(null);
    try {
      await api("POST", "/api/deposits", { amount: principal, tenorMonths: tenor });
      setOpen(false);
      setAmt("");
      loadDeposits();
    } catch (e: any) {
      setFormErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Deposito" subtitle="Bunga lebih tinggi, aman" />
      <View style={styles.pad}>
        {err ? <ErrorBox message={err} /> : null}

        <Card style={{ marginBottom: spacing.lg }}>
          <Text style={styles.cardTitle}>Suku bunga tahunan</Text>
          <View style={styles.rateRow}>
            {tenors.map((t) => (
              <View key={t} style={styles.rateItem}>
                <Text style={styles.ratePct}>{Number(rates[String(t)]).toFixed(2)}%</Text>
                <Text style={styles.rateTenor}>{t} bln</Text>
              </View>
            ))}
          </View>
          <Button title="Buka deposito" icon="add" onPress={() => setOpen(true)} style={{ marginTop: spacing.md }} />
        </Card>

        <SectionHeader title="Deposito aktif" />
      </View>

      <View style={styles.pad}>
        {deposits === null ? (
          <Card soft><EmptyState text="Memuat…" /></Card>
        ) : deposits.length === 0 ? (
          <Card soft><EmptyState icon="trending-up-outline" text="Belum ada deposito. Mulai dari Rp 1 juta." /></Card>
        ) : (
          deposits.map((d) => (
            <Card key={d.id} style={{ marginBottom: spacing.md }}>
              <View style={styles.depTop}>
                <Text style={styles.depPrincipal}>{formatMoney(d.principal, "IDR")}</Text>
                <Pill label={d.status} tone={d.status === "ACTIVE" ? "success" : "neutral"} />
              </View>
              <Divider />
              <DepRow label="Tenor" value={`${d.tenorMonths} bulan`} />
              <DepRow label="Bunga" value={`${Number(d.ratePercent).toFixed(2)}% · ${formatMoney(d.interest, "IDR")}`} />
              <DepRow label="Total cair" value={formatMoney(d.totalPayout, "IDR")} />
              <DepRow label="Jatuh tempo" value={formatDate(d.maturityAt)} />
            </Card>
          ))
        )}
      </View>

      <Sheet visible={open} onClose={() => setOpen(false)} title="Buka deposito">
        <Field
          label="Nominal pokok"
          value={amt}
          onChangeText={(v) => setAmt(v.replace(/\D/g, ""))}
          keyboardType="number-pad"
          placeholder="mis. 10000000"
          hint={`Minimal ${formatMoney(MIN, "IDR")}`}
        />
        <Text style={styles.label}>Tenor</Text>
        <View style={styles.chips}>
          {tenors.map((t) => (
            <Pressable key={t} onPress={() => setTenor(t)} style={[styles.chip, tenor === t && styles.chipSel]}>
              <Text style={[styles.chipText, tenor === t && styles.chipTextSel]}>{t} bln · {Number(rates[String(t)]).toFixed(2)}%</Text>
            </Pressable>
          ))}
        </View>

        {principal > 0 ? (
          <View style={styles.projection}>
            <DepRow label="Estimasi bunga" value={formatMoney(interest, "IDR")} />
            <DepRow label="Total saat cair" value={formatMoney(total, "IDR")} />
          </View>
        ) : null}

        {formErr ? <ErrorBox message={formErr} /> : null}
        <Button title="Buka deposito" onPress={submit} loading={saving} />
      </Sheet>
    </View>
  );
}

function DepRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.depRow}>
      <Text style={styles.depLabel}>{label}</Text>
      <Text style={styles.depValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  pad: { paddingHorizontal: spacing.lg },
  cardTitle: { fontSize: 15, fontWeight: "800", color: colors.ink, marginBottom: spacing.md },
  rateRow: { flexDirection: "row", justifyContent: "space-around" },
  rateItem: { alignItems: "center" },
  ratePct: { fontSize: 22, fontWeight: "800", color: colors.primary },
  rateTenor: { fontSize: 12.5, color: colors.muted, marginTop: 2 },

  depTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  depPrincipal: { fontSize: 18, fontWeight: "800", color: colors.ink },
  depRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 },
  depLabel: { fontSize: 13.5, color: colors.muted },
  depValue: { fontSize: 13.5, fontWeight: "600", color: colors.ink },

  label: { fontSize: 13, fontWeight: "600", color: colors.muted2, marginBottom: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: spacing.lg },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  chipSel: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder },
  chipText: { fontSize: 13, color: colors.muted2, fontWeight: "600" },
  chipTextSel: { color: colors.primaryDark },

  projection: { backgroundColor: colors.surfaceSoft, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.lg },
});
