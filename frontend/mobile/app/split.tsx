// Split bill / patungan. Buat tagihan bersama (nama, total, jumlah peserta),
// pantau progres pembayaran, dan tandai peserta sudah bayar.
import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { api } from "../lib/api";
import { SplitBill } from "../lib/types";
import { formatMoney } from "../lib/money";
import { formatDate } from "../lib/format";
import { colors, spacing, radius } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Card, Button, Field, ErrorBox, EmptyState, Pill } from "../components/ui";
import { Sheet } from "../components/sheet";

export default function SplitScreen() {
  const [splits, setSplits] = useState<SplitBill[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [total, setTotal] = useState("");
  const [count, setCount] = useState("");
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(() => {
    api<SplitBill[]>("GET", "/api/splits/me").then(setSplits).catch((e) => setErr(e.message));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function create() {
    const n = name.trim();
    const t = parseInt(total.replace(/\D/g, "") || "0", 10) || 0;
    const c = parseInt(count.replace(/\D/g, "") || "0", 10) || 0;
    if (n.length < 2) { setFormErr("Nama minimal 2 karakter"); return; }
    if (t < 1) { setFormErr("Total harus lebih dari 0"); return; }
    if (c < 2) { setFormErr("Peserta minimal 2 orang"); return; }
    setSaving(true);
    setFormErr(null);
    try {
      await api("POST", "/api/splits", { name: n, totalAmount: t, participantCount: c });
      setOpen(false);
      setName(""); setTotal(""); setCount("");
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
      <AppHeader title="Split bill" subtitle="Patungan jadi gampang" />
      <View style={styles.pad}>
        {err ? <ErrorBox message={err} /> : null}
        <Button title="Buat patungan baru" icon="add" onPress={() => setOpen(true)} style={{ marginBottom: spacing.lg }} />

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

                <View style={styles.progressWrap}>
                  <View style={[styles.progressBar, { width: `${pct}%` }]} />
                </View>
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
        <Field label="Nama patungan" value={name} onChangeText={setName} placeholder="mis. Makan malam tim" />
        <Field label="Total tagihan" value={total} onChangeText={(v) => setTotal(v.replace(/\D/g, ""))} keyboardType="number-pad" placeholder="mis. 300000" />
        <Field label="Jumlah peserta" value={count} onChangeText={(v) => setCount(v.replace(/\D/g, ""))} keyboardType="number-pad" placeholder="mis. 4" />
        {formErr ? <ErrorBox message={formErr} /> : null}
        <Button title="Buat patungan" onPress={create} loading={saving} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  pad: { paddingHorizontal: spacing.lg },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: spacing.md },
  name: { fontSize: 16, fontWeight: "800", color: colors.ink },
  sub: { fontSize: 12.5, color: colors.muted, marginTop: 3 },
  progressWrap: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceSoft, overflow: "hidden" },
  progressBar: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  perPerson: { fontSize: 12.5, color: colors.muted2, marginTop: spacing.sm, marginBottom: spacing.md },
});
