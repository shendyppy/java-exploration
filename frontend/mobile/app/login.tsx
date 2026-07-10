// Layar Masuk — sesuai prototype: hero gradient + headline, form User ID/password,
// dan "Masuk dengan Biometrik" (Face ID di iOS / sidik jari di Android via
// expo-local-authentication). Kredensial demo disimpan aman setelah login pertama.
import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../lib/api";
import { useSession, SessionUser } from "../lib/session";
import { demoEmail } from "../lib/brand";
import { colors, spacing, radius } from "../lib/theme";
import { ErrorBox } from "../components/ui";
import {
  BiometricKind,
  biometricAvailable,
  biometricIcon,
  biometricKind,
  biometricLabel,
  authenticate,
  getCredential,
  saveCredential,
} from "../lib/biometric";

type AuthResponse = { accessToken: string; user: SessionUser };

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signIn } = useSession();
  const [email, setEmail] = useState(demoEmail("alice"));
  const [password, setPassword] = useState("password123");
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioKind, setBioKind] = useState<BiometricKind>("generic");
  const bioName = biometricLabel(bioKind);

  useEffect(() => {
    (async () => {
      setBioAvailable(await biometricAvailable());
      setBioKind(await biometricKind());
    })();
  }, []);

  async function doLogin(mail: string, pass: string) {
    setErr(null);
    setLoading(true);
    try {
      const data = await api<AuthResponse>("POST", "/api/auth/login", { email: mail, password: pass });
      await saveCredential({ email: mail, password: pass });
      await signIn(data.accessToken, data.user);
      router.replace("/");
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function bioLogin() {
    setErr(null);
    if (!bioAvailable) {
      setErr("Perangkat belum mendukung atau belum mendaftarkan biometrik.");
      return;
    }
    const cred = await getCredential();
    if (!cred) {
      setErr(`Masuk sekali dengan password untuk mengaktifkan ${bioName}.`);
      return;
    }
    const ok = await authenticate(`Masuk ke Nabunk dengan ${bioName}`);
    if (!ok) return;
    doLogin(cred.email, cred.password);
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* Hero */}
          <LinearGradient
            colors={[colors.heroFrom, colors.heroMid, "#9a3412"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.hero, { paddingTop: insets.top + 22 }]}
          >
            <View style={styles.blobA} />
            <View style={styles.blobB} />
            <View style={styles.brandRow}>
              <View style={styles.logoBadge}>
                <Text style={styles.logoN}>n</Text>
                <View style={styles.logoDot} />
              </View>
              <Text style={styles.wordmark}>nabunk</Text>
            </View>
            <View style={styles.ojk}>
              <Ionicons name="shield-checkmark" size={14} color={colors.white} />
              <Text style={styles.ojkText}>Berizin & diawasi OJK · LPS</Text>
            </View>
            <Text style={styles.heroTitle}>Nabung gampang,{"\n"}bayar sat-set.</Text>
          </LinearGradient>

          {/* Form */}
          <View style={styles.form}>
            <Text style={styles.eyebrow}>Selamat datang kembali</Text>
            <Text style={styles.title}>Masuk yuk!</Text>
            <Text style={styles.subtitle}>Pakai email dan password Nabunk kamu.</Text>

            <Text style={styles.label}>Email</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="person-outline" size={19} color={colors.faint} />
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                placeholder="nama@nabunk.test"
                placeholderTextColor={colors.faint}
                style={styles.input}
              />
            </View>

            <Text style={styles.label}>Password</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="lock-closed-outline" size={19} color={colors.faint} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPw}
                placeholder="Masukkan password"
                placeholderTextColor={colors.faint}
                style={styles.input}
              />
              <Pressable onPress={() => setShowPw((s) => !s)} hitSlop={8}>
                <Ionicons name={showPw ? "eye-off-outline" : "eye-outline"} size={19} color={colors.faint} />
              </Pressable>
            </View>

            {err ? <ErrorBox message={err} /> : null}

            <Pressable
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] }]}
              onPress={() => doLogin(email, password)}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <>
                  <Text style={styles.primaryText}>Masuk</Text>
                  <Ionicons name="arrow-forward" size={19} color={colors.white} />
                </>
              )}
            </Pressable>

            <View style={styles.divider}>
              <View style={styles.line} />
              <Text style={styles.orText}>atau</Text>
              <View style={styles.line} />
            </View>

            <Pressable
              style={({ pressed }) => [styles.bioBtn, pressed && { opacity: 0.85 }]}
              onPress={bioLogin}
              disabled={loading}
            >
              <Ionicons name={biometricIcon(bioKind)} size={20} color={colors.primary} />
              <Text style={styles.bioText}>Masuk dengan {bioAvailable ? bioName : "Biometrik"}</Text>
            </Pressable>

            <View style={styles.demoRow}>
              <Text style={styles.demoLabel}>Coba akun demo:</Text>
              {[{ label: "Alice", email: demoEmail("alice") }, { label: "Bob", email: demoEmail("bob") }].map((d) => (
                <Pressable key={d.email} onPress={() => { setEmail(d.email); setPassword("password123"); }} style={styles.demoChip}>
                  <Text style={styles.demoChipText}>{d.label}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchText}>Belum punya akun?</Text>
              <Pressable onPress={() => router.push("/register")} hitSlop={8}>
                <Text style={styles.switchLink}>Buka rekening 5 menit</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surfaceSofter },

  hero: { paddingHorizontal: 24, paddingBottom: 30, overflow: "hidden" },
  blobA: { position: "absolute", right: -70, top: -60, width: 210, height: 210, borderRadius: 105, backgroundColor: "rgba(255,255,255,0.08)" },
  blobB: { position: "absolute", left: -50, bottom: -90, width: 180, height: 180, borderRadius: 90, backgroundColor: "rgba(255,255,255,0.06)" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoBadge: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
  logoN: { color: colors.primary, fontWeight: "800", fontSize: 21, lineHeight: 24, marginTop: -2 },
  logoDot: { position: "absolute", top: 7, right: 7, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  wordmark: { color: colors.white, fontWeight: "800", fontSize: 19, letterSpacing: -0.4 },
  ojk: {
    flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.16)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, marginTop: 24,
  },
  ojkText: { color: colors.white, fontSize: 11, fontWeight: "600" },
  heroTitle: { color: colors.white, fontSize: 27, fontWeight: "800", letterSpacing: -0.9, marginTop: 16, lineHeight: 32 },

  form: { paddingHorizontal: 22, paddingTop: 24, paddingBottom: 30 },
  eyebrow: { fontSize: 12, fontWeight: "700", color: colors.primaryHover, letterSpacing: 0.4, textTransform: "uppercase", marginBottom: 7 },
  title: { fontSize: 22, fontWeight: "800", color: colors.ink, letterSpacing: -0.6, marginBottom: 5 },
  subtitle: { fontSize: 12.5, color: colors.muted, marginBottom: 22 },

  label: { fontSize: 12, fontWeight: "600", color: colors.ink, marginBottom: 7 },
  inputWrap: {
    flexDirection: "row", alignItems: "center", gap: 10,
    height: 48, borderWidth: 1.5, borderColor: colors.borderInput, borderRadius: 13,
    paddingHorizontal: 14, backgroundColor: colors.surface, marginBottom: 14,
  },
  input: { flex: 1, fontSize: 14, color: colors.ink },

  primaryBtn: {
    height: 50, borderRadius: 13, backgroundColor: colors.primary,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    shadowColor: colors.primary, shadowOpacity: 0.5, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 4,
  },
  primaryText: { color: colors.white, fontSize: 15, fontWeight: "700" },

  divider: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 18 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  orText: { fontSize: 11, color: colors.faint },

  bioBtn: {
    height: 48, borderRadius: 13, borderWidth: 1.5, borderColor: colors.borderInput, backgroundColor: colors.surface,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9,
  },
  bioText: { fontSize: 14, fontWeight: "600", color: colors.ink },

  demoRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: spacing.lg, flexWrap: "wrap" },
  demoLabel: { color: colors.muted, fontSize: 12.5 },
  demoChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder },
  demoChipText: { color: colors.primaryDark, fontWeight: "700", fontSize: 12.5 },

  switchRow: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: spacing.xl },
  switchText: { color: colors.muted2, fontSize: 12.5 },
  switchLink: { color: colors.primaryHover, fontWeight: "700", fontSize: 12.5 },
});
