// Transfer antar rekening — alur berlangkah:
// 0) nomor tujuan → inquiry nama, 1) sumber + nominal + catatan + kategori,
// 2) OTP (di profile local, OTP dikembalikan API & di-prefill), 3) struk.
import { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { api } from "../lib/api";
import { Account, AccountInquiry, Txn } from "../lib/types";
import { accountLabel } from "../lib/account";
import { currencyMeta, toMinorUnits, minorToDecimalString, formatMoneyMinor, sanitizeAmountInput } from "../lib/money";
import { randomId } from "../lib/format";
import { colors, spacing, radius } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Card, Button, Field, ErrorBox, Icon, Divider, Pill } from "../components/ui";
import { Ionicons } from "@expo/vector-icons";

const CATEGORIES = [
  { key: "TRANSFER", label: "Transfer" },
  { key: "FOOD", label: "Makanan" },
  { key: "SHOPPING", label: "Belanja" },
  { key: "TRANSPORT", label: "Transportasi" },
  { key: "BILLS", label: "Tagihan" },
  { key: "ENTERTAINMENT", label: "Hiburan" },
  { key: "SAVINGS", label: "Nabung" },
];

export default function TransferScreen() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [fromAccountNumber, setFromAccountNumber] = useState("");
  const [toAccountNumber, setToAccountNumber] = useState("");
  const [recipient, setRecipient] = useState<AccountInquiry | null>(null);
  const [amountRaw, setAmountRaw] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState("TRANSFER");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Txn | null>(null);
  const [idempotencyKey] = useState(randomId);

  const [checking, setChecking] = useState(false);
  const [rekErr, setRekErr] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => {
        setAccounts(accs);
        const main = accs.find((a) => (a.category ?? "MAIN") === "MAIN") ?? accs[0];
        if (main) setFromAccountNumber(main.accountNumber);
      })
      .catch((e) => setErr(e.message));
  }, []);

  const fromAccount = useMemo(
    () => accounts.find((a) => a.accountNumber === fromAccountNumber),
    [accounts, fromAccountNumber]
  );
  const currency = fromAccount?.currency ?? recipient?.currency ?? "IDR";
  const { fraction } = currencyMeta(currency);
  const amountMinor = useMemo(() => toMinorUnits(amountRaw, fraction), [amountRaw, fraction]);
  const balanceMinor = useMemo(
    () => (fromAccount ? toMinorUnits(fromAccount.balance, fraction) : 0n),
    [fromAccount, fraction]
  );
  const remaining = balanceMinor - amountMinor;

  async function checkRecipient() {
    const acct = toAccountNumber.trim();
    if (!acct) return;
    setChecking(true);
    setRekErr(null);
    setRecipient(null);
    try {
      const res = await api<AccountInquiry>("GET", `/api/accounts/${acct}/inquiry`);
      setRecipient(res);
      setStep(1);
    } catch (e: any) {
      setRekErr(e.message);
    } finally {
      setChecking(false);
    }
  }

  const detailError = useMemo(() => {
    if (!fromAccount) return "Pilih sumber dana";
    if (fromAccount.status !== "ACTIVE") return "Sumber dana tidak aktif";
    if (fromAccountNumber === toAccountNumber) return "Sumber & tujuan tidak boleh sama";
    if (amountMinor <= 0n) return "Nominal harus lebih dari 0";
    if (remaining < 0n) return "Saldo tidak mencukupi";
    return null;
  }, [fromAccount, fromAccountNumber, toAccountNumber, amountMinor, remaining]);

  const payload = () => ({
    fromAccountNumber,
    toAccountNumber,
    amount: minorToDecimalString(amountMinor, fraction),
    description: note || undefined,
    idempotencyKey,
    category,
  });

  async function requestOtp() {
    if (detailError) return;
    setErr(null);
    setLoading(true);
    try {
      const res = await api<string | null>("POST", "/api/transfers/otp", payload());
      setDevOtp(res ?? null);
      if (res) setOtp(res);
      setStep(2);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function confirm() {
    setErr(null);
    setLoading(true);
    try {
      const res = await api<Txn>("POST", "/api/transfers", { ...payload(), otp });
      setReceipt(res);
      setStep(3);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Transfer" subtitle={`Langkah ${Math.min(step + 1, 4)} dari 4`} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Step 0: tujuan */}
        {step === 0 && (
          <Card>
            <Text style={styles.stepTitle}>Ke rekening tujuan</Text>
            <Field
              label="Nomor rekening tujuan"
              value={toAccountNumber}
              onChangeText={(v) => setToAccountNumber(v.replace(/\D/g, ""))}
              keyboardType="number-pad"
              placeholder="mis. 8002222222222"
            />
            {rekErr ? <ErrorBox message={rekErr} /> : null}
            <Button title="Cek nama penerima" onPress={checkRecipient} loading={checking} />
          </Card>
        )}

        {/* Step 1: nominal */}
        {step === 1 && (
          <>
            <Card style={{ marginBottom: spacing.lg }}>
              <View style={styles.recipientRow}>
                <View style={styles.recipientAvatar}>
                  <Ionicons name="person" size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.recipientName}>{recipient?.accountHolderName}</Text>
                  <Text style={styles.recipientAcc}>{recipient?.accountNumber}</Text>
                </View>
                <Pressable onPress={() => setStep(0)} hitSlop={8}>
                  <Text style={styles.change}>Ubah</Text>
                </Pressable>
              </View>
            </Card>

            <Card>
              <Text style={styles.stepTitle}>Sumber dana</Text>
              {accounts
                .filter((a) => (a.category ?? "MAIN") === "MAIN")
                .map((a) => {
                  const sel = a.accountNumber === fromAccountNumber;
                  return (
                    <Pressable key={a.id} onPress={() => setFromAccountNumber(a.accountNumber)} style={[styles.srcRow, sel && styles.srcRowSel]}>
                      <Ionicons name={sel ? "radio-button-on" : "radio-button-off"} size={20} color={sel ? colors.primary : colors.faint} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.srcLabel}>{accountLabel(a)} · {a.accountNumber}</Text>
                        <Text style={styles.srcBal}>Saldo {formatMoneyMinor(toMinorUnits(a.balance, currencyMeta(a.currency).fraction), a.currency)}</Text>
                      </View>
                    </Pressable>
                  );
                })}

              <View style={{ height: spacing.lg }} />
              <Field
                label="Nominal"
                value={amountRaw}
                onChangeText={(v) => setAmountRaw(sanitizeAmountInput(v, fraction))}
                keyboardType="decimal-pad"
                placeholder="0"
              />
              <Field label="Catatan (opsional)" value={note} onChangeText={setNote} placeholder="mis. Bayar makan siang" />

              <Text style={styles.label}>Kategori</Text>
              <View style={styles.chips}>
                {CATEGORIES.map((c) => (
                  <Pressable key={c.key} onPress={() => setCategory(c.key)} style={[styles.chip, category === c.key && styles.chipSel]}>
                    <Text style={[styles.chipText, category === c.key && styles.chipTextSel]}>{c.label}</Text>
                  </Pressable>
                ))}
              </View>

              {amountMinor > 0n ? (
                <Text style={styles.remaining}>Sisa saldo: {formatMoneyMinor(remaining, currency)}</Text>
              ) : null}
              {detailError && amountMinor > 0n ? <ErrorBox message={detailError} /> : null}
              {err ? <ErrorBox message={err} /> : null}
              <Button title="Lanjut" onPress={requestOtp} loading={loading} disabled={!!detailError} />
            </Card>
          </>
        )}

        {/* Step 2: OTP */}
        {step === 2 && (
          <Card>
            <Text style={styles.stepTitle}>Masukkan OTP</Text>
            <Text style={styles.otpHint}>
              Kode verifikasi dikirim ke nomor terdaftar.
              {devOtp ? ` (Demo: ${devOtp})` : ""}
            </Text>
            <Field
              label="Kode OTP"
              value={otp}
              onChangeText={(v) => setOtp(v.replace(/\D/g, ""))}
              keyboardType="number-pad"
              placeholder="6 digit"
              maxLength={6}
            />
            <View style={styles.summaryBox}>
              <SummaryRow label="Penerima" value={recipient?.accountHolderName ?? ""} />
              <SummaryRow label="Nominal" value={formatMoneyMinor(amountMinor, currency)} />
            </View>
            {err ? <ErrorBox message={err} /> : null}
            <Button title="Konfirmasi transfer" onPress={confirm} loading={loading} />
            <Button title="Kembali" variant="ghost" onPress={() => setStep(1)} />
          </Card>
        )}

        {/* Step 3: receipt */}
        {step === 3 && receipt && (
          <Card style={{ alignItems: "center" }}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark" size={40} color={colors.white} />
            </View>
            <Text style={styles.successTitle}>Transfer berhasil</Text>
            <Text style={styles.successAmount}>{formatMoneyMinor(amountMinor, currency)}</Text>
            <View style={[styles.summaryBox, { alignSelf: "stretch", marginTop: spacing.lg }]}>
              <SummaryRow label="Ke" value={recipient?.accountHolderName ?? ""} />
              <SummaryRow label="Rekening" value={toAccountNumber} />
              {receipt.referenceId ? <SummaryRow label="Ref" value={receipt.referenceId} /> : null}
              {note ? <SummaryRow label="Catatan" value={note} /> : null}
            </View>
            <Button title="Selesai" onPress={() => router.replace("/")} style={{ alignSelf: "stretch", marginTop: spacing.lg }} />
            <Button title="Transfer lagi" variant="ghost" onPress={() => {
              setStep(0); setToAccountNumber(""); setRecipient(null); setAmountRaw(""); setNote(""); setOtp(""); setReceipt(null);
            }} style={{ alignSelf: "stretch" }} />
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.sumRow}>
      <Text style={styles.sumLabel}>{label}</Text>
      <Text style={styles.sumValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 40 },
  stepTitle: { fontSize: 16, fontWeight: "800", color: colors.ink, marginBottom: spacing.md },
  label: { fontSize: 13, fontWeight: "600", color: colors.muted2, marginBottom: 8 },

  recipientRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  recipientAvatar: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  recipientName: { fontSize: 15.5, fontWeight: "700", color: colors.ink },
  recipientAcc: { fontSize: 13, color: colors.muted, marginTop: 2 },
  change: { color: colors.primary, fontWeight: "700", fontSize: 13 },

  srcRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 10, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, marginBottom: 8 },
  srcRowSel: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  srcLabel: { fontSize: 14, fontWeight: "600", color: colors.ink },
  srcBal: { fontSize: 12.5, color: colors.muted, marginTop: 2 },

  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: spacing.md },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  chipSel: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder },
  chipText: { fontSize: 13, color: colors.muted2, fontWeight: "600" },
  chipTextSel: { color: colors.primaryDark },

  remaining: { fontSize: 13, color: colors.muted2, marginBottom: spacing.md },

  otpHint: { fontSize: 13.5, color: colors.muted2, marginBottom: spacing.lg, lineHeight: 19 },
  summaryBox: { backgroundColor: colors.surfaceSoft, borderRadius: radius.md, padding: spacing.md, gap: 8, marginBottom: spacing.lg },
  sumRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  sumLabel: { fontSize: 13, color: colors.muted },
  sumValue: { fontSize: 13.5, fontWeight: "600", color: colors.ink, flexShrink: 1, textAlign: "right" },

  successIcon: { width: 72, height: 72, borderRadius: 999, backgroundColor: colors.success, alignItems: "center", justifyContent: "center", marginTop: spacing.sm },
  successTitle: { fontSize: 18, fontWeight: "800", color: colors.ink, marginTop: spacing.md },
  successAmount: { fontSize: 26, fontWeight: "800", color: colors.ink, marginTop: 4, letterSpacing: -0.5 },
});
