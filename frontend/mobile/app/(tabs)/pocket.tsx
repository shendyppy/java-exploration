// Tab Pocket. Daftar pocket tabungan + progress target, buat pocket baru,
// dan pindah dana (topup/withdraw) via bottom sheet.
import { useCallback, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { useFocusEffect } from "expo-router";
import { api } from "../../lib/api";
import { Account } from "../../lib/types";
import { accountLabel } from "../../lib/account";
import { pickPocketIcon } from "../../lib/pocket-icon";
import { currencyMeta, formatMoneyMinor, toMinorUnits } from "../../lib/money";
import { colors, spacing, radius } from "../../lib/theme";
import { Screen, Card, Button, Field, ErrorBox, EmptyState, Pill, Icon } from "../../components/ui";
import { Sheet } from "../../components/sheet";
import { Ionicons } from "@expo/vector-icons";

export default function PocketScreen() {
  const [pockets, setPockets] = useState<Account[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Create sheet
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  // Move sheet
  const [moveAcc, setMoveAcc] = useState<Account | null>(null);
  const [moveKind, setMoveKind] = useState<"topup" | "withdraw">("topup");
  const [moveAmt, setMoveAmt] = useState("");
  const [moveErr, setMoveErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setErr(null);
    try {
      const accs = await api<Account[]>("GET", "/api/accounts/me");
      setPockets(accs.filter((a) => a.category === "POCKET"));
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

  async function createPocket() {
    const n = name.trim();
    if (n.length < 2) { setFormErr("Nama pocket minimal 2 karakter"); return; }
    setSaving(true);
    setFormErr(null);
    try {
      const tgt = parseInt(target.replace(/\D/g, "") || "0", 10) || 0;
      await api("POST", "/api/accounts", {
        category: "POCKET",
        name: n,
        currency: "IDR",
        targetAmount: tgt > 0 ? tgt : null,
      });
      setCreateOpen(false);
      setName("");
      setTarget("");
      load();
    } catch (e: any) {
      setFormErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  function openMove(p: Account, kind: "topup" | "withdraw") {
    setMoveAcc(p);
    setMoveKind(kind);
    setMoveAmt("");
    setMoveErr(null);
  }

  async function confirmMove() {
    if (!moveAcc) return;
    const amount = parseInt(moveAmt.replace(/\D/g, "") || "0", 10) || 0;
    if (amount < 1) { setMoveErr("Nominal minimal Rp 1"); return; }
    setBusy(true);
    setMoveErr(null);
    try {
      await api("POST", `/api/accounts/${moveAcc.accountNumber}/${moveKind}`, { amount });
      setMoveAcc(null);
      load();
    } catch (e: any) {
      setMoveErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  const totalMinor = (pockets ?? []).reduce<bigint>(
    (acc, p) => acc + toMinorUnits(p.balance, currencyMeta(p.currency).fraction),
    0n
  );

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <View style={styles.header}>
        <Text style={styles.h1}>Pocket</Text>
        <Text style={styles.total}>Total {formatMoneyMinor(totalMinor, "IDR")}</Text>
      </View>

      {err ? <ErrorBox message={err} /> : null}

      <Button title="Buat pocket baru" icon="add" onPress={() => setCreateOpen(true)} style={{ marginBottom: spacing.lg }} />

      {pockets === null ? (
        <Card soft><EmptyState text="Memuat…" /></Card>
      ) : pockets.length === 0 ? (
        <Card soft>
          <EmptyState icon="wallet-outline" text="Belum ada pocket. Buat target tabungan seperti 'Liburan' atau 'Dana Darurat'." />
        </Card>
      ) : (
        pockets.map((p) => {
          const f = currencyMeta(p.currency).fraction;
          const bal = toMinorUnits(p.balance, f);
          const tgt = p.targetAmount ? toMinorUnits(p.targetAmount, f) : 0n;
          const pct = tgt > 0n ? Math.min(Number((bal * 100n) / tgt), 100) : 0;
          return (
            <Card key={p.id} style={styles.pocketCard}>
              <View style={styles.pocketTop}>
                <View style={styles.pocketIcon}>
                  <Ionicons name={pickPocketIcon(p.name)} size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pocketName}>{accountLabel(p)}</Text>
                  <Text style={styles.pocketBal}>{formatMoneyMinor(bal, p.currency)}</Text>
                </View>
                {tgt > 0n ? <Pill label={`${pct}%`} tone={pct >= 100 ? "success" : "primary"} /> : null}
              </View>

              {tgt > 0n ? (
                <View style={styles.progressWrap}>
                  <View style={[styles.progressBar, { width: `${pct}%` }]} />
                </View>
              ) : null}
              {tgt > 0n ? (
                <Text style={styles.targetText}>Target {formatMoneyMinor(tgt, p.currency)}</Text>
              ) : null}

              <View style={styles.actions}>
                <Button title="Tambah" icon="arrow-down" variant="outline" onPress={() => openMove(p, "topup")} style={{ flex: 1 }} />
                <Button title="Tarik" icon="arrow-up" variant="ghost" onPress={() => openMove(p, "withdraw")} style={{ flex: 1 }} />
              </View>
            </Card>
          );
        })
      )}

      {/* Create sheet */}
      <Sheet visible={createOpen} onClose={() => setCreateOpen(false)} title="Pocket baru">
        <Field label="Nama pocket" value={name} onChangeText={setName} placeholder="mis. Liburan Bali" />
        <Field
          label="Target (opsional)"
          value={target}
          onChangeText={(v) => setTarget(v.replace(/\D/g, ""))}
          keyboardType="number-pad"
          placeholder="mis. 5000000"
          hint="Kosongkan jika tanpa target"
        />
        {formErr ? <ErrorBox message={formErr} /> : null}
        <Button title="Buat pocket" onPress={createPocket} loading={saving} />
      </Sheet>

      {/* Move sheet */}
      <Sheet
        visible={!!moveAcc}
        onClose={() => setMoveAcc(null)}
        title={moveKind === "topup" ? `Tambah ke ${moveAcc ? accountLabel(moveAcc) : ""}` : `Tarik dari ${moveAcc ? accountLabel(moveAcc) : ""}`}
      >
        <Field
          label="Nominal"
          value={moveAmt}
          onChangeText={(v) => setMoveAmt(v.replace(/\D/g, ""))}
          keyboardType="number-pad"
          placeholder="0"
        />
        {moveErr ? <ErrorBox message={moveErr} /> : null}
        <Button
          title={moveKind === "topup" ? "Tambah dana" : "Tarik dana"}
          onPress={confirmMove}
          loading={busy}
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: spacing.sm, marginBottom: spacing.lg },
  h1: { fontSize: 26, fontWeight: "800", color: colors.ink, letterSpacing: -0.5 },
  total: { fontSize: 14, color: colors.muted, marginTop: 2 },

  pocketCard: { marginBottom: spacing.lg, gap: spacing.md },
  pocketTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  pocketIcon: {
    width: 46, height: 46, borderRadius: 13, backgroundColor: colors.primarySoft,
    alignItems: "center", justifyContent: "center",
  },
  pocketName: { fontSize: 15.5, fontWeight: "700", color: colors.ink },
  pocketBal: { fontSize: 14, color: colors.muted2, marginTop: 2 },

  progressWrap: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceSoft, overflow: "hidden" },
  progressBar: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  targetText: { fontSize: 12.5, color: colors.muted, marginTop: -4 },

  actions: { flexDirection: "row", gap: spacing.md },
});
