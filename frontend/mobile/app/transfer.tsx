// Transfer antar rekening Nabunk — alur berlangkah (match prototype):
// 0) favorit + no.rekening → inquiry (kartu hasil orange),
// 1) nominal (MoneyInput + presets) + sumber dana + catatan + kategori,
// 2) OTP (backend OTP, bukan FaceID/PIN — logika dipertahankan),
// 3) struk sukses (Pop + Ripple hijau).
import { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { api } from "../lib/api";
import { Account, AccountInquiry, Txn, TransferRecipient } from "../lib/types";
import { accountLabel } from "../lib/account";
import { currencyMeta, toMinorUnits, minorToDecimalString, formatMoneyMinor } from "../lib/money";
import { randomId, initials } from "../lib/format";
import { colors, spacing, radius } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Button, Field, MoneyInput, ErrorBox } from "../components/ui";
import { FadeSlideIn, Pop, Ripple } from "../components/anim";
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

// Warna avatar favorit (dirotasi). Tidak ada data warna dari backend → siklik.
const FAV_BG = ["#F97316", "#EA580C", "#0FA8A0", "#3B82F6", "#7C5CF6", "#E8A33D"];
const PRESETS = [
  { label: "50 rb", value: "50000" },
  { label: "100 rb", value: "100000" },
  { label: "500 rb", value: "500000" },
  { label: "1 jt", value: "1000000" },
];

export default function TransferScreen() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [favorites, setFavorites] = useState<TransferRecipient[]>([]);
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
  const [rekFocus, setRekFocus] = useState(false);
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
    // Favorit = penerima transfer terbaru (endpoint nyata).
    api<TransferRecipient[]>("GET", "/api/accounts/me/transfer-recipients")
      .then(setFavorites)
      .catch(() => {});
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

  async function checkRecipient(acctArg?: string) {
    const acct = (acctArg ?? toAccountNumber).trim();
    if (!acct) return;
    setToAccountNumber(acct);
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

  const recipientInitial = (recipient?.accountHolderName ?? toAccountNumber).trim().charAt(0).toUpperCase() || "?";

  return (
    <View style={styles.container}>
      <AppHeader title="Transfer" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Step 0: tujuan + favorit */}
        {step === 0 && (
          <FadeSlideIn key="s0" style={{ flex: 1 }}>
            {/* Favorit */}
            {favorites.length > 0 ? (
              <View>
                <Text style={styles.fieldLabel}>Kirim ke favorit</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.favScroll}>
                  {favorites.map((f, i) => (
                    <Pressable
                      key={f.accountNumber}
                      style={styles.favBtn}
                      onPress={() => checkRecipient(f.accountNumber)}
                    >
                      <View style={[styles.favAvatar, { backgroundColor: FAV_BG[i % FAV_BG.length] }]}>
                        <Text style={styles.favInitial}>{initials(f.accountHolderName) || "?"}</Text>
                      </View>
                      <Text style={styles.favName} numberOfLines={1}>{f.accountHolderName.split(/\s+/)[0]}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* Nomor rekening + Cek */}
            <Text style={styles.fieldLabel}>Nomor Rekening</Text>
            <View style={styles.rekRow}>
              <TextInput
                value={toAccountNumber}
                onChangeText={(v) => setToAccountNumber(v.replace(/\D/g, ""))}
                onFocus={() => setRekFocus(true)}
                onBlur={() => setRekFocus(false)}
                keyboardType="number-pad"
                placeholder="mis. 7788112345"
                placeholderTextColor={colors.faint}
                style={[styles.rekInput, rekFocus && styles.rekInputFocus]}
              />
              <Pressable
                onPress={() => checkRecipient()}
                disabled={!toAccountNumber.trim() || checking}
                style={({ pressed }) => [styles.cekBtn, (!toAccountNumber.trim() || checking) && styles.cekBtnDisabled, pressed && styles.cekBtnPressed]}
              >
                {checking ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.cekBtnText}>Cek</Text>}
              </Pressable>
            </View>

            {rekErr ? <ErrorBox message={rekErr} /> : null}

            {/* Hasil cek: kartu orange */}
            {recipient ? (
              <View style={styles.resultCard}>
                <View style={styles.resultAvatar}>
                  <Text style={styles.resultInitial}>{recipientInitial}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.resultName} numberOfLines={1}>{recipient.accountHolderName}</Text>
                  <Text style={styles.resultAcc}>Nabunk · {recipient.accountNumber}</Text>
                </View>
                <Ionicons name="shield-checkmark" size={21} color={colors.primary} />
              </View>
            ) : null}

            {err ? <ErrorBox message={err} /> : null}

            <View style={{ flex: 1 }} />
            <Button
              title="Lanjutkan"
              icon="arrow-forward"
              disabled={!recipient}
              onPress={() => setStep(1)}
              style={{ marginTop: spacing.md }}
            />
          </FadeSlideIn>
        )}

        {/* Step 1: nominal + sumber */}
        {step === 1 && (
          <FadeSlideIn key="s1" style={{ flex: 1 }}>
            {/* Ringkasan penerima mini */}
            <View style={styles.miniRecipient}>
              <View style={styles.miniAvatar}>
                <Text style={styles.miniInitial}>{recipientInitial}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.miniName} numberOfLines={1}>{recipient?.accountHolderName}</Text>
                <Text style={styles.miniAcc}>Nabunk · {toAccountNumber}</Text>
              </View>
              <Pressable onPress={() => setStep(0)} hitSlop={8}>
                <Text style={styles.change}>Ubah</Text>
              </Pressable>
            </View>

            {/* Nominal */}
            <Text style={styles.fieldLabel}>Nominal Transfer</Text>
            <MoneyInput
              value={amountRaw}
              onChangeText={setAmountRaw}
              placeholder="0"
              presets={PRESETS}
              onPreset={setAmountRaw}
              containerStyle={{ marginBottom: spacing.md }}
            />
            {amountMinor > 0n ? <Text style={styles.remaining}>Sisa saldo: {formatMoneyMinor(remaining, currency)}</Text> : null}

            {/* Sumber dana */}
            <Text style={styles.fieldLabel}>Sumber dana</Text>
            {accounts
              .filter((a) => (a.category ?? "MAIN") === "MAIN")
              .map((a) => {
                const sel = a.accountNumber === fromAccountNumber;
                return (
                  <Pressable
                    key={a.id}
                    onPress={() => setFromAccountNumber(a.accountNumber)}
                    style={[styles.srcRow, sel && styles.srcRowSel]}
                  >
                    <Ionicons name="wallet-outline" size={20} color={sel ? colors.primary : colors.muted2} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.srcLabel}>{accountLabel(a)}</Text>
                      <Text style={styles.srcBal}>{formatMoneyMinor(toMinorUnits(a.balance, currencyMeta(a.currency).fraction), a.currency)}</Text>
                    </View>
                    <Ionicons name={sel ? "checkmark-circle" : "ellipse-outline"} size={20} color={sel ? colors.primary : colors.faint} />
                  </Pressable>
                );
              })}

            {/* Catatan */}
            <View style={{ height: spacing.md }} />
            <Field label="Catatan (opsional)" value={note} onChangeText={setNote} placeholder="mis. Bayar makan siang" />

            {/* Kategori */}
            <Text style={styles.fieldLabel}>Kategori</Text>
            <View style={styles.chips}>
              {CATEGORIES.map((c) => (
                <Pressable key={c.key} onPress={() => setCategory(c.key)} style={[styles.chip, category === c.key && styles.chipSel]}>
                  <Text style={[styles.chipText, category === c.key && styles.chipTextSel]}>{c.label}</Text>
                </Pressable>
              ))}
            </View>

            {detailError && amountMinor > 0n ? <ErrorBox message={detailError} /> : null}
            {err ? <ErrorBox message={err} /> : null}

            <View style={{ flex: 1 }} />
            <Button title="Kirim Sekarang" onPress={requestOtp} loading={loading} disabled={!!detailError} style={{ marginTop: spacing.md }} />
          </FadeSlideIn>
        )}

        {/* Step 2: OTP (backend) */}
        {step === 2 && (
          <FadeSlideIn key="s2" style={{ flex: 1 }}>
            <Text style={styles.secureTitle}>Konfirmasi Keamanan</Text>
            <Text style={styles.secureHint}>
              Kode OTP dikirim ke nomor terdaftar untuk mengirim {formatMoneyMinor(amountMinor, currency)} ke {recipient?.accountHolderName}.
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
              <SummaryRow label="Rekening" value={toAccountNumber} />
              <SummaryRow label="Nominal" value={formatMoneyMinor(amountMinor, currency)} />
            </View>
            {err ? <ErrorBox message={err} /> : null}
            <View style={{ flex: 1 }} />
            <Button title="Konfirmasi transfer" onPress={confirm} loading={loading} style={{ marginTop: spacing.md }} />
            <Button title="Kembali" variant="ghost" onPress={() => setStep(1)} />
          </FadeSlideIn>
        )}

        {/* Step 3: struk sukses */}
        {step === 3 && receipt && (
          <FadeSlideIn key="s3" style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <View style={styles.successIconWrap}>
              <Ripple size={84} color="#16A34A" />
              <Pop style={styles.successIcon}>
                <Ionicons name="checkmark" size={44} color="#16A34A" />
              </Pop>
            </View>
            <Text style={styles.successTitle}>Transfer Berhasil!</Text>
            <Text style={styles.successTo}>Dana terkirim ke {recipient?.accountHolderName}</Text>
            <Text style={styles.successAmount}>{formatMoneyMinor(amountMinor, currency)}</Text>
            <Text style={styles.successRef}>Ref: {receipt.referenceId || "—"} · Gratis biaya admin</Text>

            <View style={[styles.summaryBox, { alignSelf: "stretch", marginTop: spacing.xl }]}>
              <SummaryRow label="Ke" value={recipient?.accountHolderName ?? ""} />
              <SummaryRow label="Rekening" value={toAccountNumber} />
              {note ? <SummaryRow label="Catatan" value={note} /> : null}
            </View>

            <Pressable style={styles.darkBtn} onPress={() => router.replace("/")}>
              <Text style={styles.darkBtnText}>Selesai</Text>
            </Pressable>
            <Button
              title="Transfer lagi"
              variant="ghost"
              onPress={() => {
                setStep(0); setToAccountNumber(""); setRecipient(null); setAmountRaw(""); setNote(""); setOtp(""); setReceipt(null);
              }}
            />
          </FadeSlideIn>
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
  content: { padding: spacing.lg, paddingBottom: 40, flexGrow: 1 },

  fieldLabel: { fontSize: 12, fontWeight: "600", color: colors.muted2, marginBottom: 7, marginTop: 4 },

  /* favorit */
  favScroll: { gap: 14, paddingVertical: 4, marginBottom: spacing.md },
  favBtn: { alignItems: "center", gap: 6, width: 60 },
  favAvatar: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  favInitial: { color: "#fff", fontWeight: "700", fontSize: 14 },
  favName: { fontSize: 10, fontWeight: "600", color: colors.inkDeep },

  /* no.rekening + cek */
  rekRow: { flexDirection: "row", gap: 8 },
  rekInput: {
    flex: 1, height: 48, borderWidth: 1.5, borderColor: colors.borderInput, borderRadius: 12,
    paddingHorizontal: 14, fontSize: 15, color: colors.ink, backgroundColor: colors.surface, fontVariant: ["tabular-nums"],
  },
  rekInputFocus: { borderColor: colors.primary },
  cekBtn: {
    height: 48, paddingHorizontal: 18, borderRadius: 12, backgroundColor: colors.ink,
    alignItems: "center", justifyContent: "center",
  },
  cekBtnDisabled: { opacity: 0.5 },
  cekBtnPressed: { opacity: 0.85 },
  cekBtnText: { color: "#fff", fontWeight: "700", fontSize: 13 },

  /* hasil cek */
  resultCard: {
    flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#FEF0E3",
    borderWidth: 1, borderColor: "#F9CFA8", borderRadius: 13, padding: 12, marginTop: 14,
  },
  resultAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  resultInitial: { color: "#fff", fontWeight: "700", fontSize: 15 },
  resultName: { fontSize: 13.5, fontWeight: "700", color: colors.ink },
  resultAcc: { fontSize: 11, color: "#8C6A45", marginTop: 2 },

  /* step 1 */
  miniRecipient: {
    flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, borderRadius: 13, padding: 11, marginBottom: 16,
  },
  miniAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  miniInitial: { color: "#fff", fontWeight: "700", fontSize: 13 },
  miniName: { fontSize: 13, fontWeight: "700", color: colors.ink },
  miniAcc: { fontSize: 11, color: colors.muted, marginTop: 2 },
  change: { color: colors.primary, fontWeight: "700", fontSize: 12 },

  remaining: { fontSize: 12.5, color: colors.muted2, marginTop: -6, marginBottom: spacing.md },

  srcRow: {
    flexDirection: "row", alignItems: "center", gap: 11, borderWidth: 1.5, borderColor: colors.borderInput,
    borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, backgroundColor: colors.surface, marginBottom: 8,
  },
  srcRowSel: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  srcLabel: { fontSize: 12.5, fontWeight: "700", color: colors.ink },
  srcBal: { fontSize: 11, color: colors.muted, marginTop: 2 },

  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: spacing.md },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  chipSel: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder },
  chipText: { fontSize: 13, color: colors.muted2, fontWeight: "600" },
  chipTextSel: { color: colors.primaryDark },

  /* step 2 OTP */
  secureTitle: { fontSize: 15, fontWeight: "800", color: colors.ink, marginBottom: 3 },
  secureHint: { fontSize: 11.5, color: colors.muted, marginBottom: spacing.lg, lineHeight: 17 },

  summaryBox: { backgroundColor: colors.surfaceSoft, borderRadius: radius.md, padding: spacing.md, gap: 8 },
  sumRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  sumLabel: { fontSize: 13, color: colors.muted },
  sumValue: { fontSize: 13.5, fontWeight: "600", color: colors.ink, flexShrink: 1, textAlign: "right" },

  /* step 3 sukses */
  successIconWrap: { width: 84, height: 84, position: "relative", alignItems: "center", justifyContent: "center" },
  successIcon: { width: 84, height: 84, borderRadius: 42, backgroundColor: "#E9F6EC", alignItems: "center", justifyContent: "center" },
  successTitle: { fontSize: 19, fontWeight: "800", color: colors.ink, marginTop: 16 },
  successTo: { fontSize: 12, color: colors.muted, marginTop: 3, textAlign: "center" },
  successAmount: { fontSize: 27, fontWeight: "800", color: colors.ink, marginTop: 10, letterSpacing: -0.6, fontVariant: ["tabular-nums"] },
  successRef: { fontSize: 11, color: "#B5A897", marginTop: 8, fontVariant: ["tabular-nums"] },

  darkBtn: {
    height: 46, alignSelf: "stretch", borderRadius: 13, backgroundColor: colors.ink,
    alignItems: "center", justifyContent: "center", marginTop: 22,
  },
  darkBtnText: { color: "#fff", fontWeight: "700", fontSize: 13.5 },
});
