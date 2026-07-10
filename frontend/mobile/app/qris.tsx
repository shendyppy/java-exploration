// QRIS — pembayaran nyata via scan kamera (mode Bayar) + tampilkan QR untuk
// menerima (mode Terima). Terhubung ke backend /api/qris/inquiry & /pay.
import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import QRCode from "react-native-qrcode-svg";
import { api } from "../lib/api";
import { Account, AccountInquiry, Txn } from "../lib/types";
import { accountLabel } from "../lib/account";
import { formatMoney, formatMoneyMinor, toMinorUnits, currencyMeta, sanitizeAmountInput } from "../lib/money";
import { randomId } from "../lib/format";
import { colors, spacing, radius } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Card, Button, Field, ErrorBox, Icon } from "../components/ui";
import { Ionicons } from "@expo/vector-icons";

type QrisInquiry = {
  merchantAccountNumber: string;
  merchantName: string;
  currency: string;
  amount: string | null;
  dynamic: boolean;
};

export default function QrisScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<"pay" | "receive">("pay");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [srcNo, setSrcNo] = useState("");

  useEffect(() => {
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => {
        setAccounts(accs);
        const main = accs.find((a) => (a.category ?? "MAIN") === "MAIN") ?? accs[0];
        if (main) setSrcNo(main.accountNumber);
      })
      .catch(() => {});
  }, []);

  return (
    <View style={styles.container}>
      <AppHeader title="QRIS" subtitle="Scan untuk bayar, atau terima" />
      <View style={styles.segment}>
        <SegBtn label="Bayar" icon="scan" active={mode === "pay"} onPress={() => setMode("pay")} />
        <SegBtn label="Terima" icon="qr-code" active={mode === "receive"} onPress={() => setMode("receive")} />
      </View>

      {mode === "pay" ? (
        <PayMode accounts={accounts} srcNo={srcNo} setSrcNo={setSrcNo} router={router} />
      ) : (
        <ReceiveMode accounts={accounts} srcNo={srcNo} setSrcNo={setSrcNo} />
      )}
    </View>
  );
}

function SegBtn({ label, icon, active, onPress }: { label: string; icon: any; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.segBtn, active && styles.segBtnActive]}>
      <Ionicons name={icon} size={16} color={active ? colors.white : colors.muted2} />
      <Text style={[styles.segText, active && styles.segTextActive]}>{label}</Text>
    </Pressable>
  );
}

/* ---------------- BAYAR (scan) ---------------- */
function PayMode({ accounts, srcNo, setSrcNo, router }: any) {
  const [permission, requestPermission] = useCameraPermissions();
  const [inquiry, setInquiry] = useState<QrisInquiry | null>(null);
  const [payloadRaw, setPayloadRaw] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [manual, setManual] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Txn | null>(null);
  const [idempotencyKey] = useState(randomId);
  const scannedRef = useRef(false);

  const src = accounts.find((a: Account) => a.accountNumber === srcNo);
  const currency = src?.currency ?? "IDR";
  const { fraction } = currencyMeta(currency);

  const doInquiry = useCallback(async (payload: string) => {
    setErr(null);
    setBusy(true);
    try {
      const res = await api<QrisInquiry>("POST", "/api/qris/inquiry", { payload });
      setInquiry(res);
      setPayloadRaw(payload);
    } catch (e: any) {
      setErr(e.message);
      scannedRef.current = false; // izinkan scan ulang setelah gagal
    } finally {
      setBusy(false);
    }
  }, []);

  function onScanned({ data }: { data: string }) {
    if (scannedRef.current) return;
    scannedRef.current = true;
    doInquiry(data);
  }

  async function pay() {
    if (!inquiry) return;
    const amount = inquiry.dynamic ? undefined : parseInt(amountRaw.replace(/\D/g, "") || "0", 10);
    if (!inquiry.dynamic && (!amount || amount <= 0)) { setErr("Masukkan nominal"); return; }
    setBusy(true);
    setErr(null);
    try {
      const res = await api<Txn>("POST", "/api/qris/pay", {
        fromAccountNumber: srcNo,
        payload: payloadRaw,
        amount,
        idempotencyKey,
      });
      setReceipt(res);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    scannedRef.current = false;
    setInquiry(null);
    setPayloadRaw("");
    setAmountRaw("");
    setReceipt(null);
    setErr(null);
  }

  // Receipt
  if (receipt) {
    const paidAmount = inquiry?.dynamic ? inquiry.amount ?? "0" : amountRaw;
    return (
      <View style={styles.pad}>
        <Card style={{ alignItems: "center" }}>
          <View style={styles.successIcon}><Ionicons name="checkmark" size={40} color={colors.white} /></View>
          <Text style={styles.successTitle}>Pembayaran berhasil</Text>
          <Text style={styles.successAmount}>{formatMoney(receipt.amount ?? paidAmount, currency)}</Text>
          <Text style={styles.successTo}>{inquiry?.merchantName}</Text>
          <Button title="Selesai" onPress={() => router.replace("/")} style={{ alignSelf: "stretch", marginTop: spacing.lg }} />
          <Button title="Scan lagi" variant="ghost" onPress={reset} style={{ alignSelf: "stretch" }} />
        </Card>
      </View>
    );
  }

  // Confirm after inquiry
  if (inquiry) {
    return (
      <View style={styles.pad}>
        <Card>
          <View style={styles.merchant}>
            <View style={styles.merchantIcon}><Ionicons name="storefront" size={24} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.merchantName}>{inquiry.merchantName}</Text>
              <Text style={styles.merchantAcc}>{inquiry.merchantAccountNumber}</Text>
            </View>
          </View>

          {inquiry.dynamic ? (
            <Text style={styles.fixedAmount}>{formatMoney(inquiry.amount ?? "0", inquiry.currency)}</Text>
          ) : (
            <Field
              label="Nominal"
              value={amountRaw}
              onChangeText={(v) => setAmountRaw(v.replace(/\D/g, ""))}
              keyboardType="number-pad"
              placeholder="0"
            />
          )}

          <Text style={styles.label}>Sumber dana</Text>
          {accounts.filter((a: Account) => (a.category ?? "MAIN") === "MAIN").map((a: Account) => {
            const sel = a.accountNumber === srcNo;
            return (
              <Pressable key={a.id} onPress={() => setSrcNo(a.accountNumber)} style={[styles.srcRow, sel && styles.srcRowSel]}>
                <Ionicons name={sel ? "radio-button-on" : "radio-button-off"} size={20} color={sel ? colors.primary : colors.faint} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.srcLabel}>{accountLabel(a)} · {a.accountNumber}</Text>
                  <Text style={styles.srcBal}>Saldo {formatMoneyMinor(toMinorUnits(a.balance, currencyMeta(a.currency).fraction), a.currency)}</Text>
                </View>
              </Pressable>
            );
          })}

          {err ? <ErrorBox message={err} /> : null}
          <Button title="Bayar sekarang" onPress={pay} loading={busy} style={{ marginTop: spacing.sm }} />
          <Button title="Batal" variant="ghost" onPress={reset} />
        </Card>
      </View>
    );
  }

  // Camera / permission
  if (!permission) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;
  }
  if (!permission.granted) {
    return (
      <View style={styles.pad}>
        <Card style={{ alignItems: "center", gap: spacing.md }}>
          <Ionicons name="camera-outline" size={44} color={colors.faint} />
          <Text style={styles.permText}>Izinkan kamera untuk memindai kode QRIS.</Text>
          <Button title="Izinkan kamera" onPress={requestPermission} style={{ alignSelf: "stretch" }} />
          <ManualEntry manual={manual} setManual={setManual} onSubmit={() => manual.trim() && doInquiry(manual.trim())} busy={busy} err={err} />
        </Card>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.cameraWrap}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={busy ? undefined : onScanned}
        />
        <View style={styles.reticle} />
        {busy ? (
          <View style={styles.scanBusy}><ActivityIndicator color={colors.white} /><Text style={styles.scanBusyText}>Membaca…</Text></View>
        ) : (
          <Text style={styles.scanHint}>Arahkan kamera ke kode QRIS</Text>
        )}
      </View>
      <View style={styles.pad}>
        {err ? <ErrorBox message={err} /> : null}
        <ManualEntry manual={manual} setManual={setManual} onSubmit={() => manual.trim() && doInquiry(manual.trim())} busy={busy} err={null} />
      </View>
    </View>
  );
}

function ManualEntry({ manual, setManual, onSubmit, busy, err }: any) {
  return (
    <View style={{ marginTop: spacing.md }}>
      <Field
        label="Atau ketik nomor rekening tujuan"
        value={manual}
        onChangeText={(v: string) => setManual(v.replace(/\D/g, ""))}
        keyboardType="number-pad"
        placeholder="mis. 8009900001"
      />
      {err ? <ErrorBox message={err} /> : null}
      <Button title="Lanjut" variant="outline" onPress={onSubmit} loading={busy} disabled={!manual.trim()} />
    </View>
  );
}

/* ---------------- TERIMA (tampilkan QR) ---------------- */
function ReceiveMode({ accounts, srcNo, setSrcNo }: any) {
  const [amountRaw, setAmountRaw] = useState("");
  const dest = accounts.find((a: Account) => a.accountNumber === srcNo);
  const amt = parseInt(amountRaw.replace(/\D/g, "") || "0", 10) || 0;
  const payload = `nabunk://pay?m=${srcNo}${amt > 0 ? `&a=${amt}` : ""}`;

  return (
    <View style={styles.pad}>
      <Card style={{ alignItems: "center" }}>
        {srcNo ? (
          <View style={styles.qrBox}>
            <QRCode value={payload} size={200} color={colors.ink} backgroundColor="#fff" />
          </View>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
        <Text style={styles.qrName}>{dest ? accountLabel(dest) : ""}</Text>
        <Text style={styles.qrAcc}>{srcNo}</Text>
        {amt > 0 ? <Text style={styles.qrAmount}>{formatMoney(amt, "IDR")}</Text> : <Text style={styles.qrStatic}>QR statis · pembayar isi nominal</Text>}
      </Card>

      <Card style={{ marginTop: spacing.lg }}>
        <Text style={styles.label}>Rekening penerima</Text>
        {accounts.filter((a: Account) => (a.category ?? "MAIN") === "MAIN").map((a: Account) => {
          const sel = a.accountNumber === srcNo;
          return (
            <Pressable key={a.id} onPress={() => setSrcNo(a.accountNumber)} style={[styles.srcRow, sel && styles.srcRowSel]}>
              <Ionicons name={sel ? "radio-button-on" : "radio-button-off"} size={20} color={sel ? colors.primary : colors.faint} />
              <Text style={styles.srcLabel}>{accountLabel(a)} · {a.accountNumber}</Text>
            </Pressable>
          );
        })}
        <View style={{ height: spacing.sm }} />
        <Field
          label="Minta nominal (opsional)"
          value={amountRaw}
          onChangeText={(v) => setAmountRaw(v.replace(/\D/g, ""))}
          keyboardType="number-pad"
          placeholder="Kosongkan untuk QR statis"
        />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  pad: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  segment: { flexDirection: "row", gap: 8, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  segBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  segBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  segText: { fontSize: 14, fontWeight: "700", color: colors.muted2 },
  segTextActive: { color: colors.white },

  cameraWrap: { height: 360, margin: spacing.lg, borderRadius: radius.xl, overflow: "hidden", backgroundColor: "#000" },
  reticle: { position: "absolute", top: "50%", left: "50%", width: 200, height: 200, marginTop: -100, marginLeft: -100, borderWidth: 3, borderColor: "rgba(255,255,255,0.9)", borderRadius: radius.lg },
  scanHint: { position: "absolute", bottom: 16, alignSelf: "center", color: colors.white, fontSize: 13, fontWeight: "600", backgroundColor: "rgba(0,0,0,0.4)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  scanBusy: { position: "absolute", bottom: 16, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(0,0,0,0.5)", paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  scanBusyText: { color: colors.white, fontSize: 13, fontWeight: "600" },

  permText: { fontSize: 14, color: colors.muted2, textAlign: "center" },

  merchant: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: spacing.lg },
  merchantIcon: { width: 50, height: 50, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  merchantName: { fontSize: 16, fontWeight: "800", color: colors.ink },
  merchantAcc: { fontSize: 12.5, color: colors.muted, marginTop: 2 },
  fixedAmount: { fontSize: 30, fontWeight: "800", color: colors.ink, textAlign: "center", marginBottom: spacing.md, letterSpacing: -0.5 },

  label: { fontSize: 13, fontWeight: "600", color: colors.muted2, marginBottom: 8 },
  srcRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, paddingHorizontal: 10, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, marginBottom: 8 },
  srcRowSel: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  srcLabel: { fontSize: 14, fontWeight: "600", color: colors.ink },
  srcBal: { fontSize: 12.5, color: colors.muted, marginTop: 2 },

  successIcon: { width: 72, height: 72, borderRadius: 999, backgroundColor: colors.success, alignItems: "center", justifyContent: "center" },
  successTitle: { fontSize: 18, fontWeight: "800", color: colors.ink, marginTop: spacing.md },
  successAmount: { fontSize: 26, fontWeight: "800", color: colors.ink, marginTop: 4, letterSpacing: -0.5 },
  successTo: { fontSize: 14, color: colors.muted, marginTop: 2 },

  qrBox: { padding: spacing.lg, backgroundColor: "#fff", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  qrName: { fontSize: 16, fontWeight: "800", color: colors.ink, marginTop: spacing.lg },
  qrAcc: { fontSize: 13, color: colors.muted, marginTop: 2, letterSpacing: 1 },
  qrAmount: { fontSize: 20, fontWeight: "800", color: colors.primary, marginTop: spacing.sm },
  qrStatic: { fontSize: 12.5, color: colors.muted, marginTop: spacing.sm },
});
