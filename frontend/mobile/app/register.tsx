// Layar Daftar. Validasi klien selaras backend (RegisterRequest):
// nama ≥3, email valid, telepon 10–15 digit, password ≥8, NIK opsional 16 digit.
import { useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import { useRouter } from "expo-router";
import { api } from "../lib/api";
import { useSession, SessionUser } from "../lib/session";
import { colors, spacing } from "../lib/theme";
import { Screen, Field, Button, ErrorBox, Icon } from "../components/ui";
import { BrandMark, Hero } from "../components/brand";

type AuthResponse = { accessToken: string; user: SessionUser };

export default function RegisterScreen() {
  const router = useRouter();
  const { signIn } = useSession();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phoneNumber: "+628",
    password: "",
    identityNumber: "",
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const blur = (k: string) => () => setTouched((t) => ({ ...t, [k]: true }));

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (form.fullName.trim().length < 3) e.fullName = "Nama minimal 3 karakter";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Format email tidak valid";
    if (!/^\+?[0-9]{10,15}$/.test(form.phoneNumber)) e.phoneNumber = "Nomor 10–15 digit, boleh diawali +";
    if (form.password.length < 8) e.password = "Password minimal 8 karakter";
    if (form.identityNumber && !/^[0-9]{16}$/.test(form.identityNumber)) e.identityNumber = "NIK harus 16 digit";
    return e;
  }, [form]);
  const valid = Object.keys(errors).length === 0;

  async function submit() {
    setTouched({ fullName: true, email: true, phoneNumber: true, password: true, identityNumber: true });
    if (!valid) return;
    setErr(null);
    setLoading(true);
    try {
      const payload = { ...form, identityNumber: form.identityNumber || undefined };
      const data = await api<AuthResponse>("POST", "/api/auth/register", payload);
      await signIn(data.accessToken, data.user);
      router.replace("/");
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  const showErr = (k: keyof typeof form) => (touched[k] ? errors[k] : undefined);

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Hero style={styles.hero}>
          <BrandMark size={48} />
          <Text style={styles.heroTitle}>Buat akun Nabunk</Text>
          <Text style={styles.heroSub}>Mulai menabung & atur keuangan dalam hitungan menit.</Text>
        </Hero>

        <View style={styles.form}>
          <Field
            label="Nama lengkap"
            value={form.fullName}
            onChangeText={set("fullName")}
            onBlur={blur("fullName")}
            placeholder="mis. Budi Santoso"
            error={showErr("fullName")}
          />
          <Field
            label="Email"
            value={form.email}
            onChangeText={set("email")}
            onBlur={blur("email")}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="nama@email.com"
            error={showErr("email")}
          />
          <Field
            label="Nomor telepon"
            value={form.phoneNumber}
            onChangeText={set("phoneNumber")}
            onBlur={blur("phoneNumber")}
            keyboardType="phone-pad"
            placeholder="+62812xxxxxxx"
            error={showErr("phoneNumber")}
          />
          <Field
            label="Password"
            value={form.password}
            onChangeText={set("password")}
            onBlur={blur("password")}
            secureTextEntry={!showPw}
            placeholder="Minimal 8 karakter"
            error={showErr("password")}
            right={
              <Pressable onPress={() => setShowPw((s) => !s)} hitSlop={8}>
                <Icon name={showPw ? "eye-off-outline" : "eye-outline"} size={20} color={colors.muted} />
              </Pressable>
            }
          />
          <Field
            label="NIK (opsional)"
            value={form.identityNumber}
            onChangeText={set("identityNumber")}
            onBlur={blur("identityNumber")}
            keyboardType="number-pad"
            placeholder="16 digit KTP"
            hint="Boleh dikosongkan"
            error={showErr("identityNumber")}
          />

          {err ? <ErrorBox message={err} /> : null}

          <Button title="Daftar" onPress={submit} loading={loading} />

          <View style={styles.switchRow}>
            <Text style={styles.switchText}>Sudah punya akun?</Text>
            <Pressable onPress={() => router.replace("/login")} hitSlop={8}>
              <Text style={styles.switchLink}>Masuk</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: spacing.xxl, paddingVertical: 28, marginTop: spacing.md, gap: 6 },
  heroTitle: { color: colors.white, fontSize: 24, fontWeight: "800", marginTop: 12, letterSpacing: -0.5 },
  heroSub: { color: "rgba(255,255,255,0.9)", fontSize: 14, lineHeight: 20 },
  form: { marginTop: spacing.xl },
  switchRow: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: spacing.xl },
  switchText: { color: colors.muted2, fontSize: 14 },
  switchLink: { color: colors.primary, fontWeight: "700", fontSize: 14 },
});
