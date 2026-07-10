// Layar Masuk. Hero gradient ringkas + form. Prefill akun demo (alice) supaya
// gampang dicoba. Sukses → simpan sesi → auth-gate redirect ke dashboard.
import { useState } from "react";
import { View, Text, StyleSheet, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import { useRouter } from "expo-router";
import { api } from "../lib/api";
import { useSession, SessionUser } from "../lib/session";
import { demoEmail } from "../lib/brand";
import { colors, spacing, radius } from "../lib/theme";
import { Screen, Field, Button, ErrorBox, Icon } from "../components/ui";
import { BrandMark, Hero } from "../components/brand";

type AuthResponse = { accessToken: string; user: SessionUser };

const DEMO = [
  { label: "Alice", email: demoEmail("alice") },
  { label: "Bob", email: demoEmail("bob") },
];

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useSession();
  const [email, setEmail] = useState(demoEmail("alice"));
  const [password, setPassword] = useState("password123");
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setErr(null);
    setLoading(true);
    try {
      const data = await api<AuthResponse>("POST", "/api/auth/login", { email, password });
      await signIn(data.accessToken, data.user);
      router.replace("/");
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Hero style={styles.hero}>
          <BrandMark size={56} />
          <Text style={styles.heroTitle}>Selamat datang</Text>
          <Text style={styles.heroSub}>Masuk untuk kelola tabungan & pengeluaranmu.</Text>
        </Hero>

        <View style={styles.form}>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            placeholder="nama@email.com"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPw}
            placeholder="Masukkan password"
            right={
              <Pressable onPress={() => setShowPw((s) => !s)} hitSlop={8}>
                <Icon name={showPw ? "eye-off-outline" : "eye-outline"} size={20} color={colors.muted} />
              </Pressable>
            }
          />

          {err ? <ErrorBox message={err} /> : null}

          <Button title="Masuk" onPress={submit} loading={loading} />

          <View style={styles.demoRow}>
            <Text style={styles.demoLabel}>Coba akun demo:</Text>
            {DEMO.map((d) => (
              <Pressable
                key={d.email}
                onPress={() => {
                  setEmail(d.email);
                  setPassword("password123");
                }}
                style={styles.demoChip}
              >
                <Text style={styles.demoChipText}>{d.label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchText}>Belum punya akun?</Text>
            <Pressable onPress={() => router.push("/register")} hitSlop={8}>
              <Text style={styles.switchLink}>Daftar</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    padding: spacing.xxl,
    paddingVertical: 34,
    marginTop: spacing.md,
    gap: 6,
  },
  heroTitle: { color: colors.white, fontSize: 26, fontWeight: "800", marginTop: 14, letterSpacing: -0.5 },
  heroSub: { color: "rgba(255,255,255,0.9)", fontSize: 14.5, lineHeight: 20 },
  form: { marginTop: spacing.xxl },
  demoRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: spacing.lg, flexWrap: "wrap" },
  demoLabel: { color: colors.muted, fontSize: 13 },
  demoChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  demoChipText: { color: colors.primaryDark, fontWeight: "700", fontSize: 13 },
  switchRow: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: spacing.xxl },
  switchText: { color: colors.muted2, fontSize: 14 },
  switchLink: { color: colors.primary, fontWeight: "700", fontSize: 14 },
});
