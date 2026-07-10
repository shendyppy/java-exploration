// Tab Pocket. Daftar pocket tabungan + progress target. Tap kartu → sheet detail
// untuk tambah/tarik dana. Tombol "Buat" → sheet buat pocket baru. Data live.
import { useCallback, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { useFocusEffect } from "expo-router";
import { api } from "../../lib/api";
import { Account, AutoSaveRule } from "../../lib/types";
import { accountLabel } from "../../lib/account";
import { resolvePocketIcon, POCKET_ICON_CHOICES } from "../../lib/pocket-icon";
import { currencyMeta, formatMoneyMinor, toMinorUnits } from "../../lib/money";
import { colors, spacing, radius, accents } from "../../lib/theme";
import { Screen, Card, Button, Field, MoneyInput, ErrorBox, EmptyState } from "../../components/ui";
import { Sheet } from "../../components/sheet";
import { PressableScale, FillBar } from "../../components/anim";
import { Ionicons } from "@expo/vector-icons";

const AUTO_RULES: { key: AutoSaveRule; label: string }[] = [
  { key: "NONE", label: "Tanpa" },
  { key: "DAILY", label: "Harian" },
  { key: "WEEKLY", label: "Mingguan" },
  { key: "MONTHLY", label: "Bulanan" },
];

/** Baris keterangan di kartu pocket: prioritaskan label auto-save, else status target. */
function pocketRuleText(p: Account): string {
  if (p.autoSaveRule && p.autoSaveRule !== "NONE" && p.autoSaveRuleLabel) return p.autoSaveRuleLabel;
  return p.targetAmount ? "Menuju target" : "Tabungan fleksibel";
}

export default function PocketScreen() {
  const [pockets, setPockets] = useState<Account[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Create sheet
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<string>(POCKET_ICON_CHOICES[0]);
  const [target, setTarget] = useState("");
  const [autoRule, setAutoRule] = useState<AutoSaveRule>("MONTHLY");
  const [autoAmt, setAutoAmt] = useState("");
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  // Detail / move sheet
  const [active, setActive] = useState<Account | null>(null);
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

  function openCreate() {
    setName("");
    setIcon(POCKET_ICON_CHOICES[0]);
    setTarget("");
    setAutoRule("MONTHLY");
    setAutoAmt("");
    setFormErr(null);
    setCreateOpen(true);
  }

  async function createPocket() {
    const n = name.trim();
    if (n.length < 2) { setFormErr("Nama pocket minimal 2 karakter"); return; }
    const tgt = parseInt(target.replace(/\D/g, "") || "0", 10) || 0;
    if (tgt < 100000) { setFormErr("Target minimal Rp 100.000"); return; }
    const auto = parseInt(autoAmt.replace(/\D/g, "") || "0", 10) || 0;
    if (autoRule !== "NONE" && auto < 1) { setFormErr("Nominal auto-save wajib diisi"); return; }
    setSaving(true);
    setFormErr(null);
    try {
      await api("POST", "/api/accounts", {
        category: "POCKET",
        name: n,
        currency: "IDR",
        targetAmount: tgt,
        iconKey: icon,
        autoSaveRule: autoRule,
        autoSaveAmount: autoRule !== "NONE" ? auto : null,
      });
      setCreateOpen(false);
      load();
    } catch (e: any) {
      setFormErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  function openDetail(p: Account) {
    setActive(p);
    setMoveKind("topup");
    setMoveAmt("");
    setMoveErr(null);
  }

  async function confirmMove() {
    if (!active) return;
    const amount = parseInt(moveAmt.replace(/\D/g, "") || "0", 10) || 0;
    if (amount < 1) { setMoveErr("Nominal minimal Rp 1"); return; }
    setBusy(true);
    setMoveErr(null);
    try {
      await api("POST", `/api/accounts/${active.accountNumber}/${moveKind}`, { amount });
      setActive(null);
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

  const activeMeta = (() => {
    if (!active) return null;
    const f = currencyMeta(active.currency).fraction;
    const bal = toMinorUnits(active.balance, f);
    const tgt = active.targetAmount ? toMinorUnits(active.targetAmount, f) : 0n;
    const pct = tgt > 0n ? Math.min(Number((bal * 100n) / tgt), 100) : 0;
    return { bal, tgt, pct };
  })();

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.h1}>Pocket</Text>
          <Text style={styles.total}>
            Total {formatMoneyMinor(totalMinor, "IDR")} · {pockets?.length ?? 0} pocket
          </Text>
        </View>
        <Pressable style={styles.createBtn} onPress={openCreate}>
          <Ionicons name="add" size={17} color={colors.white} />
          <Text style={styles.createBtnText}>Buat</Text>
        </Pressable>
      </View>

      {err ? <ErrorBox message={err} /> : null}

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
            <PressableScale key={p.id} scaleTo={0.98} style={styles.pocketCard} onPress={() => openDetail(p)}>
              <View style={styles.pocketTop}>
                <View style={[styles.pocketIcon, { backgroundColor: accents.orange.bg }]}>
                  <Ionicons name={resolvePocketIcon(p)} size={21} color={accents.orange.fg} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pocketName} numberOfLines={1}>{accountLabel(p)}</Text>
                  <Text style={styles.pocketRule} numberOfLines={1}>{pocketRuleText(p)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={19} color={colors.faint} />
              </View>
              <View style={styles.pocketAmountRow}>
                <Text style={styles.pocketBal}>{formatMoneyMinor(bal, p.currency)}</Text>
                {tgt > 0n ? <Text style={styles.pocketTarget}>target {formatMoneyMinor(tgt, p.currency)}</Text> : null}
              </View>
              <FillBar pct={tgt > 0n ? pct : 100} height={7} />
            </PressableScale>
          );
        })
      )}

      {/* Create sheet */}
      <Sheet visible={createOpen} onClose={() => setCreateOpen(false)} title="Buat Pocket baru">
        <Field label="Nama Pocket" value={name} onChangeText={setName} placeholder="mis. Dana Nikah, Sepatu Baru…" />

        <Text style={styles.fieldLabel}>Ikon</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.iconRow}>
          {POCKET_ICON_CHOICES.map((ic) => {
            const on = icon === ic;
            return (
              <Pressable key={ic} onPress={() => setIcon(ic)} style={[styles.iconChoice, on && styles.iconChoiceOn]}>
                <Ionicons name={ic} size={21} color={on ? accents.orange.fg : colors.muted2} />
              </Pressable>
            );
          })}
        </ScrollView>

        <MoneyInput
          label="Target nabung"
          value={target}
          onChangeText={setTarget}
          placeholder="0"
          presets={[{ label: "1 jt", value: "1000000" }, { label: "5 jt", value: "5000000" }, { label: "10 jt", value: "10000000" }, { label: "50 jt", value: "50000000" }]}
          onPreset={setTarget}
          hint="Minimal Rp 100.000."
          containerStyle={{ marginTop: spacing.md }}
        />

        <Text style={[styles.fieldLabel, { marginTop: spacing.lg }]}>Auto-save</Text>
        <View style={styles.ruleRow}>
          {AUTO_RULES.map((r) => {
            const on = autoRule === r.key;
            return (
              <Pressable key={r.key} style={[styles.ruleBtn, on && styles.ruleBtnOn]} onPress={() => setAutoRule(r.key)}>
                <Text style={[styles.ruleText, on && styles.ruleTextOn]}>{r.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {autoRule !== "NONE" ? (
          <MoneyInput
            label="Nominal auto-save"
            value={autoAmt}
            onChangeText={setAutoAmt}
            placeholder="0"
            fontSize={19}
            height={50}
            presets={[{ label: "100 rb", value: "100000" }, { label: "250 rb", value: "250000" }, { label: "500 rb", value: "500000" }, { label: "1 jt", value: "1000000" }]}
            onPreset={setAutoAmt}
            hint="Dipindahkan otomatis dari Saldo Utama sesuai jadwal."
            containerStyle={{ marginTop: spacing.md }}
          />
        ) : null}

        {formErr ? <ErrorBox message={formErr} /> : null}
        <Button title="Buat Pocket" onPress={createPocket} loading={saving} style={{ marginTop: spacing.md }} />
      </Sheet>

      {/* Detail / move sheet */}
      <Sheet visible={!!active} onClose={() => setActive(null)} title={active ? accountLabel(active) : ""}>
        {active && activeMeta ? (
          <>
            <Text style={styles.sheetBal}>{formatMoneyMinor(activeMeta.bal, active.currency)}</Text>
            {activeMeta.tgt > 0n ? (
              <Text style={styles.sheetMeta}>{activeMeta.pct}% dari target {formatMoneyMinor(activeMeta.tgt, active.currency)}</Text>
            ) : (
              <Text style={styles.sheetMeta}>Tabungan tanpa target</Text>
            )}
            {active.autoSaveRule && active.autoSaveRule !== "NONE" && active.autoSaveRuleLabel ? (
              <View style={styles.autoPill}>
                <Ionicons name="repeat" size={13} color={accents.orange.fg} />
                <Text style={styles.autoPillText}>{active.autoSaveRuleLabel}</Text>
              </View>
            ) : null}
            <FillBar pct={activeMeta.tgt > 0n ? activeMeta.pct : 100} height={8} style={{ marginBottom: spacing.lg }} />

            <View style={styles.segment}>
              {(["topup", "withdraw"] as const).map((k) => {
                const on = moveKind === k;
                return (
                  <Pressable key={k} style={[styles.segmentBtn, on && styles.segmentBtnOn]} onPress={() => { setMoveKind(k); setMoveErr(null); }}>
                    <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{k === "topup" ? "Tambah dana" : "Tarik dana"}</Text>
                  </Pressable>
                );
              })}
            </View>
            <MoneyInput
              label="Nominal"
              value={moveAmt}
              onChangeText={setMoveAmt}
              placeholder="0"
              presets={[{ label: "50 rb", value: "50000" }, { label: "100 rb", value: "100000" }, { label: "500 rb", value: "500000" }, { label: "1 jt", value: "1000000" }]}
              onPreset={setMoveAmt}
              containerStyle={{ marginBottom: spacing.lg }}
            />
            {moveErr ? <ErrorBox message={moveErr} /> : null}
            <Button
              title={moveKind === "topup" ? "Tambah dana" : "Tarik dana"}
              icon={moveKind === "topup" ? "arrow-down" : "arrow-up"}
              onPress={confirmMove}
              loading={busy}
            />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", marginTop: spacing.sm, marginBottom: spacing.lg },
  h1: { fontSize: 20, fontWeight: "800", color: colors.ink, letterSpacing: -0.5 },
  total: { fontSize: 12, color: colors.muted, marginTop: 2 },
  createBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    height: 38, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.primary,
  },
  createBtnText: { color: colors.white, fontWeight: "700", fontSize: 12.5 },

  pocketCard: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 18, padding: 16, marginBottom: spacing.md,
  },
  pocketTop: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 },
  pocketIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  pocketName: { fontSize: 14, fontWeight: "800", color: colors.ink },
  pocketRule: { fontSize: 11, color: colors.muted, marginTop: 1 },
  pocketAmountRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 7 },
  pocketBal: { fontSize: 16, fontWeight: "800", color: colors.ink },
  pocketTarget: { fontSize: 11, color: colors.muted },

  fieldLabel: { fontSize: 13, fontWeight: "600", color: colors.muted2, marginBottom: 8 },
  iconRow: { gap: 8, paddingRight: 4 },
  iconChoice: {
    width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.surfaceSoft, borderWidth: 2, borderColor: "transparent",
  },
  iconChoiceOn: { borderColor: colors.primary, backgroundColor: accents.orange.bg },

  ruleRow: { flexDirection: "row", gap: 7 },
  ruleBtn: {
    flex: 1, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center",
    borderWidth: 1.5, borderColor: colors.borderInput, backgroundColor: colors.surface,
  },
  ruleBtnOn: { borderColor: colors.primary, backgroundColor: accents.orange.bg },
  ruleText: { fontSize: 12, fontWeight: "700", color: colors.sub },
  ruleTextOn: { color: colors.primaryDark },

  autoPill: {
    flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start",
    backgroundColor: accents.orange.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4,
    marginTop: 8, marginBottom: 4,
  },
  autoPillText: { fontSize: 11.5, fontWeight: "700", color: colors.primaryDark },

  sheetBal: { fontSize: 26, fontWeight: "800", color: colors.ink, letterSpacing: -0.6 },
  sheetMeta: { fontSize: 12, color: colors.muted, marginTop: 3, marginBottom: 10 },
  segment: { flexDirection: "row", gap: 6, backgroundColor: colors.surfaceSoft, padding: 4, borderRadius: radius.md, marginBottom: spacing.lg },
  segmentBtn: { flex: 1, height: 36, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  segmentBtnOn: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primarySoftBorder },
  segmentText: { fontSize: 12.5, fontWeight: "700", color: colors.sub },
  segmentTextOn: { color: colors.primaryDark },
});
