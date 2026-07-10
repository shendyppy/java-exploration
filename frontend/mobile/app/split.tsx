// Split bill / patungan. Daftar patungan (+ progress FillBar), tandai peserta
// bayar, dan buat patungan baru (Sheet): nama + total (MoneyInput) + selector
// jumlah peserta (termasuk kamu) + preview per-orang. Backend count-based
// (participantCount = teman + kamu; perPerson = ceil(total/count)).
import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { api } from "../lib/api";
import { SplitBill } from "../lib/types";
import { formatMoney } from "../lib/money";
import { formatDate } from "../lib/format";
import { colors, spacing } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Card, Button, Field, MoneyInput, ErrorBox, EmptyState, Pill } from "../components/ui";
import { Sheet } from "../components/sheet";
import { FillBar } from "../components/anim";
import { Ionicons } from "@expo/vector-icons";

const TOTAL_PRESETS = [
  { label: "50 rb", value: "50000" },
  { label: "100 rb", value: "100000" },
  { label: "250 rb", value: "250000" },
  { label: "500 rb", value: "500000" },
];

export default function SplitScreen() {
  const [splits, setSplits] = useState<SplitBill[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [total, setTotal] = useState("");
  const [count, setCount] = useState(2); // termasuk kamu
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(() => {
    api<SplitBill[]>("GET", "/api/splits/me").then(setSplits).catch((e) => setErr(e.message));
  }, []);

  useEffect(() => { load(); }, [load]);

  const totalN = parseInt(total.replace(/\D/g, "") || "0", 10) || 0;
  const perPerson = count >= 2 ? Math.ceil(totalN / count) : 0;

  async function create() {
    const n = name.trim();
    if (n.length < 2) { setFormErr("Nama minimal 2 karakter"); return; }
    if (totalN < 1) { setFormErr("Total harus lebih dari 0"); return; }
    if (count < 2) { setFormErr("Peserta minimal 2 orang"); return; }
    setSaving(true);
    setFormErr(null);
    try {
      await api("POST", "/api/splits", { name: n, totalAmount: totalN, participantCount: count });
      setOpen(false);
      setName(""); setTotal(""); setCount(2);
      load();
    } catch (e: any) {
      setFormErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function markPaid(id: number) {
    setBusyId(id);
    try {
      await api("POST", `/api/splits/${id}/mark-paid`);
      load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Split Bill" />
      <View style={styles.pad}>
        {err ? <ErrorBox message={err} /> : null}
        <Button title="Buat patungan baru" icon="add" onPress={() => { setFormErr(null); setOpen(true); }} style={{ marginBottom: spacing.lg }} />

        {splits === null ? (
          <Card soft><EmptyState text="Memuat…" /></Card>
        ) : splits.length === 0 ? (
          <Card soft><EmptyState icon="people-outline" text="Belum ada patungan. Buat untuk bagi tagihan makan, kado, atau trip." /></Card>
        ) : (
          splits.map((s) => {
            const pct = s.participantCount > 0 ? Math.round((s.paidCount * 100) / s.participantCount) : 0;
            return (
              <Card key={s.id} style={{ marginBottom: spacing.lg }}>
                <View style={styles.top}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{s.name}</Text>
                    <Text style={styles.sub}>{formatMoney(s.totalAmount, "IDR")} · {s.participantCount} orang · {formatDate(s.createdAt)}</Text>
                  </View>
                  <Pill label={s.settled ? "Lunas" : `${pct}%`} tone={s.settled ? "success" : "primary"} />
                </View>

                <FillBar pct={s.settled ? 100 : pct} height={8} style={{ marginTop: 2 }} />
                <Text style={styles.perPerson}>
                  {formatMoney(s.perPerson, "IDR")}/orang · {s.paidCount}/{s.participantCount} sudah bayar
                </Text>

                {!s.settled ? (
                  <Button title="Tandai 1 bayar" icon="checkmark" variant="outline" loading={busyId === s.id} onPress={() => markPaid(s.id)} />
                ) : null}
              </Card>
            );
          })
        )}
      </View>

      <Sheet visible={open} onClose={() => setOpen(false)} title="Patungan baru">
        <Field label="Nama tagihan" value={name} onChangeText={setName} placeholder="mis. Makan malam Sabtu" />

        <MoneyInput
          label="Total tagihan"
          value={total}
          onChangeText={setTotal}
          placeholder="0"
          presets={TOTAL_PRESETS}
          onPreset={setTotal}
          containerStyle={{ marginBottom: spacing.md }}
        />

        {/* Selector jumlah peserta (termasuk kamu) */}
        <Text style={styles.fieldLabel}>Jumlah peserta (termasuk kamu)</Text>
        <View style={styles.stepper}>
          <Pressable onPress={() => setCount((c) => Math.max(2, c - 1))} style={[styles.stepBtn, count <= 2 && styles.stepBtnDisabled]}>
            <Ionicons name="remove" size={18} color={count <= 2 ? colors.faint : colors.ink} />
          </Pressable>
          <Text style={styles.stepVal}>{count}</Text>
          <Pressable onPress={() => setCount((c) => Math.min(20, c + 1))} style={[styles.stepBtn, count >= 20 && styles.stepBtnDisabled]}>
            <Ionicons name="add" size={18} color={count >= 20 ? colors.faint : colors.ink} />
          </Pressable>
        </View>
        <View style={styles.countChips}>
          {[2, 3, 4, 5].map((n) => (
            <Pressable key={n} style={[styles.countChip, count === n && styles.countChipOn]} onPress={() => setCount(n)}>
              <Text style={[styles.countChipText, count === n && styles.countChipTextOn]}>{n}</Text>
            </Pressable>
          ))}
        </View>

        {/* Preview per-orang */}
        {totalN > 0 ? (
          <View style={styles.previewCard}>
            <Text style={styles.previewLabel}>Per orang ({count} orang)</Text>
            <Text style={styles.previewValue}>{formatMoney(perPerson, "IDR")}</Text>
          </View>
        ) : null}

        {formErr ? <ErrorBox message={formErr} /> : null}
        <Button title="Kirim permintaan" icon="send" onPress={create} loading={saving} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  pad: { paddingHorizontal: spacing.lg },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: spacing.sm },
  name: { fontSize: 16, fontWeight: "800", color: colors.ink },
  sub: { fontSize: 12.5, color: colors.muted, marginTop: 3 },
  perPerson: { fontSize: 12.5, color: colors.muted2, marginTop: spacing.sm, marginBottom: spacing.md },

  fieldLabel: { fontSize: 13, fontWeight: "600", color: colors.muted2, marginBottom: 8, marginTop: 4 },

  stepper: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 24, marginBottom: 12 },
  stepBtn: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.borderInput,
    alignItems: "center", justifyContent: "center",
  },
  stepBtnDisabled: { opacity: 0.5 },
  stepVal: { fontSize: 26, fontWeight: "800", color: colors.ink, minWidth: 48, textAlign: "center", fontVariant: ["tabular-nums"] },

  countChips: { flexDirection: "row", gap: 8, marginBottom: spacing.md },
  countChip: {
    flex: 1, height: 38, borderRadius: 11, borderWidth: 1.5, borderColor: colors.borderInput, backgroundColor: colors.surface,
    alignItems: "center", justifyContent: "center",
  },
  countChipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  countChipText: { fontSize: 14, fontWeight: "700", color: colors.muted2 },
  countChipTextOn: { color: colors.primaryDark },

  previewCard: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    backgroundColor: "#FEF0E3", borderRadius: 13, paddingHorizontal: 15, paddingVertical: 12, marginBottom: spacing.lg,
  },
  previewLabel: { fontSize: 11.5, color: "#8C6A45" },
  previewValue: { fontSize: 17, fontWeight: "800", color: colors.primaryDark, fontVariant: ["tabular-nums"] },
});
