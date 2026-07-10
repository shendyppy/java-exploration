// QRIS — pembayaran nyata via scan kamera FULL-SCREEN (mode Bayar) + tampilkan QR
// besar untuk menerima (mode Terima). Terhubung ke backend /api/qris/inquiry & /pay.
import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import QRCode from "react-native-qrcode-svg";
import { api } from "../lib/api";
import { Account, Txn } from "../lib/types";
import { accountLabel } from "../lib/account";
import { formatMoney, formatMoneyMinor, toMinorUnits, currencyMeta } from "../lib/money";
import { randomId } from "../lib/format";
import { colors, spacing, radius } from "../lib/theme";
import { Button, Field, MoneyInput, ErrorBox } from "../components/ui";
import { Pop, Scanline } from "../components/anim";
import { Ionicons } from "@expo/vector-icons";

type QrisInquiry = {
  merchantAccountNumber: string;
  merchantName: string;
  currency: string;
  amount: string | null;
  dynamic: boolean;
};

const FRAME = 244;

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

  return mode === "pay" ? (
    <PayMode accounts={accounts} srcNo={srcNo} setSrcNo={setSrcNo} router={router} mode={mode} setMode={setMode} />
  ) : (
    <ReceiveMode accounts={accounts} srcNo={srcNo} setSrcNo={setSrcNo} router={router} mode={mode} setMode={setMode} />
  );
}

/* ---- Segment melayang (Bayar / Terima) ---- */
function ModeToggle({ mode, setMode }: { mode: "pay" | "receive"; setMode: (m: "pay" | "receive") => void }) {
  return (
    <View style={styles.modeToggle}>
      {(["pay", "receive"] as const).map((m) => {
        const on = mode === m;
        return (
          <Pressable key={m} onPress={() => setMode(m)} style={[styles.modeBtn, on && styles.modeBtnOn]}>
            <Ionicons name={m === "pay" ? "scan" : "qr-code"} size={15} color={on ? colors.white : "rgba(255,255,255,0.75)"} />
            <Text style={[styles.modeText, on && styles.modeTextOn]}>{m === "pay" ? "Bayar" : "Terima"}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- BAYAR (scan full-screen) ---------------- */
function PayMode({ accounts, srcNo, setSrcNo, router, mode, setMode }: any) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [inquiry, setInquiry] = useState<QrisInquiry | null>(null);
  const [payloadRaw, setPayloadRaw] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [manual, setManual] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Txn | null>(null);
  const [idempotencyKey] = useState(randomId);
  const scannedRef = useRef(false);

  const currency = accounts.find((a: Account) => a.accountNumber === srcNo)?.currency ?? "IDR";

  const doInquiry = useCallback(async (payload: string) => {
    setErr(null);
    setBusy(true);
    try {
      const res = await api<QrisInquiry>("POST", "/api/qris/inquiry", { payload });
      setInquiry(res);
      setPayloadRaw(payload);
      setShowManual(false);
    } catch (e: any) {
      setErr(e.message);
      scannedRef.current = false;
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
      const res = await api<Txn>("POST", "/api/qris/pay", { fromAccountNumber: srcNo, payload: payloadRaw, amount, idempotencyKey });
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

  /* ---- Receipt ---- */
  if (receipt) {
    const paidAmount = inquiry?.dynamic ? inquiry.amount ?? "0" : amountRaw;
    return (
      <View style={styles.lightScreen}>
        <StatusBar style="dark" />
        <View style={[styles.successWrap, { paddingTop: insets.top }]}>
          <Pop style={styles.successIcon}>
            <Ionicons name="checkmark" size={44} color={colors.white} />
          </Pop>
          <Text style={styles.successTitle}>Pembayaran Berhasil!</Text>
          <Text style={styles.successTo}>{inquiry?.merchantName}</Text>
          <Text style={styles.successAmount}>{formatMoney(receipt.amount ?? paidAmount, currency)}</Text>
          <View style={{ height: spacing.xl }} />
          <Button title="Selesai" onPress={() => router.replace("/")} style={{ alignSelf: "stretch" }} />
          <Button title="Scan lagi" variant="ghost" onPress={reset} style={{ alignSelf: "stretch" }} />
        </View>
      </View>
    );
  }

  /* ---- Konfirmasi setelah inquiry ---- */
  if (inquiry) {
    return (
      <View style={styles.lightScreen}>
        <StatusBar style="dark" />
        <LightHeader title="Pembayaran QRIS" onBack={reset} insets={insets} />
        <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
          <View style={styles.merchant}>
            <View style={styles.merchantIcon}><Ionicons name="storefront" size={22} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.merchantName}>{inquiry.merchantName}</Text>
              <Text style={styles.merchantAcc}>QRIS · {inquiry.merchantAccountNumber}</Text>
            </View>
            <Ionicons name="checkmark-circle" size={22} color={colors.success} />
          </View>

          {inquiry.dynamic ? (
            <Text style={styles.fixedAmount}>{formatMoney(inquiry.amount ?? "0", inquiry.currency)}</Text>
          ) : (
            <MoneyInput
              label="Nominal pembayaran"
              value={amountRaw}
              onChangeText={setAmountRaw}
              placeholder="0"
              presets={[{ label: "20 rb", value: "20000" }, { label: "50 rb", value: "50000" }, { label: "100 rb", value: "100000" }, { label: "200 rb", value: "200000" }]}
              onPreset={setAmountRaw}
            />
          )}

          <Text style={styles.srcHeader}>Sumber dana</Text>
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
        </ScrollView>
      </View>
    );
  }

  /* ---- Izin kamera belum ada ---- */
  if (permission && !permission.granted) {
    return (
      <View style={styles.lightScreen}>
        <StatusBar style="dark" />
        <LightHeader title="Scan QRIS" onBack={() => router.back()} insets={insets} />
        <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
          <View style={styles.permCard}>
            <Ionicons name="camera-outline" size={44} color={colors.faint} />
            <Text style={styles.permText}>Izinkan kamera untuk memindai kode QRIS.</Text>
            <Button title="Izinkan kamera" onPress={requestPermission} style={{ alignSelf: "stretch" }} />
          </View>
          <ManualEntry manual={manual} setManual={setManual} onSubmit={() => manual.trim() && doInquiry(manual.trim())} busy={busy} err={err} />
        </ScrollView>
      </View>
    );
  }

  /* ---- Kamera FULL-SCREEN ---- */
  return (
    <View style={styles.fsCamera}>
      <StatusBar style="light" />
      {permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={busy ? undefined : onScanned}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.center]}><ActivityIndicator color={colors.white} /></View>
      )}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {/* top bar */}
        <View style={[styles.camTop, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} style={styles.circleBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={22} color={colors.white} />
          </Pressable>
          <Text style={styles.camTitle}>Scan QRIS</Text>
          <Pressable onPress={() => setTorch((t) => !t)} style={[styles.circleBtn, torch && styles.circleBtnOn]} hitSlop={8}>
            <Ionicons name={torch ? "flash" : "flash-off"} size={19} color={torch ? colors.primaryDark : colors.white} />
          </Pressable>
        </View>

        <ModeToggle mode={mode} setMode={setMode} />

        {/* frame */}
        <View style={styles.frameArea} pointerEvents="none">
          <View style={styles.frame}>
            <View style={[styles.corner, styles.cTL]} />
            <View style={[styles.corner, styles.cTR]} />
            <View style={[styles.corner, styles.cBL]} />
            <View style={[styles.corner, styles.cBR]} />
            {!busy ? <Scanline travel={FRAME - 12} /> : null}
          </View>
          <Text style={styles.camHint}>{busy ? "Membaca kode…" : "Arahkan kamera ke kode QRIS"}</Text>
          {busy ? <ActivityIndicator color={colors.white} style={{ marginTop: 10 }} /> : null}
        </View>

        {/* bottom */}
        <View style={[styles.camBottom, { paddingBottom: insets.bottom + 16 }]}>
          {err ? <View style={styles.camErr}><Text style={styles.camErrText}>{err}</Text></View> : null}
          <Pressable onPress={() => setShowManual((s) => !s)} style={styles.manualToggle}>
            <Ionicons name="keypad-outline" size={18} color={colors.white} />
            <Text style={styles.manualToggleText}>Ketik nomor rekening manual</Text>
          </Pressable>
        </View>
      </View>

      {/* manual overlay */}
      {showManual ? (
        <View style={styles.manualOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowManual(false)} />
          <View style={[styles.manualSheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.handle} />
            <ManualEntry manual={manual} setManual={setManual} onSubmit={() => manual.trim() && doInquiry(manual.trim())} busy={busy} err={err} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function LightHeader({ title, onBack, insets }: { title: string; onBack: () => void; insets: { top: number } }) {
  return (
    <View style={[styles.lightHeader, { paddingTop: insets.top + 6 }]}>
      <Pressable onPress={onBack} hitSlop={10} style={styles.lightBack}>
        <Ionicons name="chevron-back" size={24} color={colors.ink} />
      </Pressable>
      <Text style={styles.lightTitle}>{title}</Text>
      <View style={styles.lightBack} />
    </View>
  );
}

function ManualEntry({ manual, setManual, onSubmit, busy, err }: any) {
  return (
    <View>
      <Field
        label="Nomor rekening tujuan"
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

/* ---------------- TERIMA (QR besar) ---------------- */
function ReceiveMode({ accounts, srcNo, setSrcNo, router, mode, setMode }: any) {
  const insets = useSafeAreaInsets();
  const [amountRaw, setAmountRaw] = useState("");
  const dest = accounts.find((a: Account) => a.accountNumber === srcNo);
  const amt = parseInt(amountRaw.replace(/\D/g, "") || "0", 10) || 0;
  const payload = `nabunk://pay?m=${srcNo}${amt > 0 ? `&a=${amt}` : ""}`;

  return (
    <View style={styles.receiveScreen}>
      <StatusBar style="light" />
      <View style={[styles.camTop, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.circleBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color={colors.white} />
        </Pressable>
        <Text style={styles.camTitle}>Terima Pembayaran</Text>
        <View style={styles.circleBtn} />
      </View>
      <ModeToggle mode={mode} setMode={setMode} />

      <ScrollView contentContainerStyle={styles.receiveBody} keyboardShouldPersistTaps="handled">
        <View style={styles.qrCard}>
          {srcNo ? (
            <View style={styles.qrBox}>
              <QRCode value={payload} size={230} color={colors.ink} backgroundColor="#fff" />
            </View>
          ) : (
            <ActivityIndicator color={colors.primary} />
          )}
          <Text style={styles.qrName}>{dest ? accountLabel(dest) : ""}</Text>
          <Text style={styles.qrAcc}>{srcNo}</Text>
          {amt > 0 ? (
            <Text style={styles.qrAmount}>{formatMoney(amt, "IDR")}</Text>
          ) : (
            <Text style={styles.qrStatic}>QR statis · pembayar isi nominal</Text>
          )}
        </View>

        <View style={styles.receiveCard}>
          <Text style={styles.srcHeader}>Rekening penerima</Text>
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
          <MoneyInput label="Minta nominal (opsional)" value={amountRaw} onChangeText={setAmountRaw} placeholder="0" hint="Kosongkan untuk QR statis" presets={[{ label: "20 rb", value: "20000" }, { label: "50 rb", value: "50000" }, { label: "100 rb", value: "100000" }, { label: "200 rb", value: "200000" }]} onPreset={setAmountRaw} />
        </View>
      </ScrollView>
    </View>
  );
}

const CORNER = 30;
const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },

  /* full-screen camera */
  fsCamera: { flex: 1, backgroundColor: "#0d0b08" },
  camTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingBottom: 6 },
  circleBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(0,0,0,0.35)", alignItems: "center", justifyContent: "center" },
  circleBtnOn: { backgroundColor: colors.white },
  camTitle: { color: colors.white, fontSize: 15.5, fontWeight: "700" },

  modeToggle: { flexDirection: "row", alignSelf: "center", gap: 4, backgroundColor: "rgba(0,0,0,0.4)", padding: 4, borderRadius: radius.pill, marginTop: 6 },
  modeBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 18, paddingVertical: 8, borderRadius: radius.pill },
  modeBtnOn: { backgroundColor: colors.primary },
  modeText: { color: "rgba(255,255,255,0.75)", fontSize: 13, fontWeight: "700" },
  modeTextOn: { color: colors.white },

  frameArea: { flex: 1, alignItems: "center", justifyContent: "center" },
  frame: { width: FRAME, height: FRAME, justifyContent: "center" },
  corner: { position: "absolute", width: CORNER, height: CORNER, borderColor: colors.primary },
  cTL: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 12 },
  cTR: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 12 },
  cBL: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 12 },
  cBR: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 12 },
  camHint: { color: "rgba(255,255,255,0.85)", fontSize: 13, fontWeight: "600", marginTop: 22, backgroundColor: "rgba(0,0,0,0.35)", paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill },

  camBottom: { paddingHorizontal: spacing.lg },
  camErr: { backgroundColor: "rgba(192,57,43,0.9)", padding: 10, borderRadius: radius.md, marginBottom: 10 },
  camErrText: { color: colors.white, fontSize: 12.5, textAlign: "center" },
  manualToggle: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 48, borderRadius: radius.md, backgroundColor: "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" },
  manualToggleText: { color: colors.white, fontSize: 13.5, fontWeight: "600" },

  manualOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  manualSheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.xl },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, alignSelf: "center", marginBottom: spacing.lg },

  /* light screens (confirm / receipt / permission) */
  lightScreen: { flex: 1, backgroundColor: colors.surfaceSofter },
  lightHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  lightBack: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  lightTitle: { flex: 1, textAlign: "center", fontSize: 15.5, fontWeight: "700", color: colors.ink },
  pad: { paddingHorizontal: spacing.lg, paddingBottom: 40, paddingTop: spacing.sm },

  merchant: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: 15, marginBottom: spacing.lg },
  merchantIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  merchantName: { fontSize: 15, fontWeight: "800", color: colors.ink },
  merchantAcc: { fontSize: 11.5, color: colors.muted, marginTop: 2 },
  fixedAmount: { fontSize: 30, fontWeight: "800", color: colors.ink, textAlign: "center", marginBottom: spacing.md, letterSpacing: -0.5 },

  srcHeader: { fontSize: 12.5, fontWeight: "600", color: colors.muted2, marginBottom: 8, marginTop: 4 },
  srcRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface, marginBottom: 8 },
  srcRowSel: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  srcLabel: { fontSize: 13.5, fontWeight: "600", color: colors.ink },
  srcBal: { fontSize: 12, color: colors.muted, marginTop: 2 },

  permCard: { alignItems: "center", gap: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.xl, marginBottom: spacing.lg },
  permText: { fontSize: 14, color: colors.muted2, textAlign: "center" },

  /* receipt */
  successWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.xl },
  successIcon: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.success, alignItems: "center", justifyContent: "center" },
  successTitle: { fontSize: 20, fontWeight: "800", color: colors.ink, marginTop: spacing.lg },
  successTo: { fontSize: 13, color: colors.muted, marginTop: 3 },
  successAmount: { fontSize: 28, fontWeight: "800", color: colors.ink, marginTop: 10, letterSpacing: -0.6 },

  /* receive */
  receiveScreen: { flex: 1, backgroundColor: "#12100d" },
  receiveBody: { padding: spacing.lg, paddingBottom: 40 },
  qrCard: { alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, marginTop: spacing.sm },
  qrBox: { padding: spacing.md, backgroundColor: "#fff", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  qrName: { fontSize: 16, fontWeight: "800", color: colors.ink, marginTop: spacing.lg },
  qrAcc: { fontSize: 13, color: colors.muted, marginTop: 2, letterSpacing: 1 },
  qrAmount: { fontSize: 22, fontWeight: "800", color: colors.primary, marginTop: spacing.sm },
  qrStatic: { fontSize: 12.5, color: colors.muted, marginTop: spacing.sm },
  receiveCard: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg, marginTop: spacing.lg },
});
