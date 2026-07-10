// Tab Profil. Kartu profil (avatar gradient + badge), menu (Edit, Kartu, Insights),
// preferensi (toggle lokal), info akun & bantuan, dan keluar. Edit → PUT /api/users/me.
import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, Switch, Alert as RNAlert } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../lib/api";
import { useSession, SessionUser } from "../../lib/session";
import { formatDate, initials } from "../../lib/format";
import { brand } from "../../lib/brand";
import { colors, spacing, radius, accents, AccentName } from "../../lib/theme";
import { Screen, Button, Field, ErrorBox } from "../../components/ui";
import { Sheet } from "../../components/sheet";

type UpdateResponse = { accessToken: string; refreshToken: string; user: SessionUser };
type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

const TOGGLE_DEFS: { key: string; label: string; sub: string; icon: IoniconName }[] = [
  { key: "face", label: "Login Biometrik", sub: "Face ID / sidik jari", icon: "finger-print" },
  { key: "notif", label: "Notifikasi Transaksi", sub: "Push real-time", icon: "notifications" },
  { key: "quick", label: "Transfer Cepat", sub: "Tanpa OTP di bawah Rp 100 rb", icon: "flash" },
  { key: "promo", label: "Info Promo", sub: "Penawaran & cashback", icon: "megaphone" },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut, signIn } = useSession();
  const [joinedAt, setJoinedAt] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", phoneNumber: "" });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Record<string, boolean>>({ face: true, notif: true, quick: true, promo: false });

  useEffect(() => {
    api<{ joinedAt?: string }>("GET", "/api/users/me")
      .then((r) => setJoinedAt(r.joinedAt ?? null))
      .catch(() => {});
  }, []);

  const openEdit = useCallback(() => {
    if (!user) return;
    setForm({ fullName: user.fullName, email: user.email, phoneNumber: user.phoneNumber });
    setErr(null);
    setEditOpen(true);
  }, [user]);

  async function save() {
    setSaving(true);
    setErr(null);
    try {
      const res = await api<UpdateResponse>("PUT", "/api/users/me", form);
      await signIn(res.accessToken, res.user);
      setEditOpen(false);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  function confirmLogout() {
    RNAlert.alert("Keluar", "Yakin ingin keluar dari akun?", [
      { text: "Batal", style: "cancel" },
      {
        text: "Keluar",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/login");
        },
      },
    ]);
  }

  const userId = user?.email?.split("@")[0] ?? "";

  return (
    <Screen>
      <Text style={styles.h1}>Profil</Text>

      {/* Profile card */}
      <View style={styles.profileCard}>
        <LinearGradient colors={[colors.heroFrom, colors.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(user?.fullName)}</Text>
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>{user?.fullName}</Text>
          <Text style={styles.handle} numberOfLines={1}>{userId} · {user?.role ?? "Nasabah"}</Text>
          <View style={styles.verified}>
            <Ionicons name="shield-checkmark" size={13} color={colors.primaryDark} />
            <Text style={styles.verifiedText}>Terverifikasi</Text>
          </View>
        </View>
      </View>

      {/* Menu */}
      <View style={styles.card}>
        <MenuRow icon="create-outline" accent="orange" label="Edit Profil" sub="Nama, email & nomor telepon" onPress={openEdit} />
        <MenuRow icon="card" accent="amber" label="Kelola Kartu" sub="Kartu virtual, limit & keamanan" onPress={() => router.push("/kartu")} border />
        <MenuRow icon="pie-chart" accent="orange" label="Insights Keuangan" sub="Analisa pengeluaran bulananmu" onPress={() => router.push({ pathname: "/riwayat", params: { view: "insights" } })} border />
      </View>

      {/* Preferences */}
      <View style={[styles.card, { marginTop: spacing.md }]}>
        {TOGGLE_DEFS.map((t, i) => (
          <View key={t.key} style={[styles.toggleRow, i > 0 && styles.rowBorder]}>
            <View style={[styles.menuIcon, { backgroundColor: colors.surfaceSoft }]}>
              <Ionicons name={t.icon} size={18} color={colors.primaryHover} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuLabel}>{t.label}</Text>
              <Text style={styles.menuSub}>{t.sub}</Text>
            </View>
            <Switch
              value={!!prefs[t.key]}
              onValueChange={(v) => setPrefs((p) => ({ ...p, [t.key]: v }))}
              trackColor={{ false: colors.borderInput, true: colors.primary }}
              thumbColor={colors.white}
              ios_backgroundColor={colors.borderInput}
            />
          </View>
        ))}
      </View>

      {/* Info */}
      <View style={[styles.card, { marginTop: spacing.md }]}>
        <MenuRow icon="call-outline" accent="teal" label="Nomor telepon" sub={user?.phoneNumber || "-"} />
        <MenuRow icon="calendar-outline" accent="violet" label="Bergabung" sub={joinedAt ? formatDate(joinedAt) : "-"} border />
        <MenuRow icon="help-circle-outline" accent="blue" label="Bantuan" sub={brand.supportEmail} border />
        <MenuRow icon="information-circle-outline" accent="neutral" label="Tentang" sub={`${brand.displayName} · v1.0.0`} border />
      </View>

      <Pressable style={styles.logout} onPress={confirmLogout}>
        <Text style={styles.logoutText}>Keluar</Text>
        <Ionicons name="log-out-outline" size={19} color={colors.danger} />
      </Pressable>

      <Sheet visible={editOpen} onClose={() => setEditOpen(false)} title="Edit profil">
        <Field label="Nama lengkap" value={form.fullName} onChangeText={(v) => setForm((f) => ({ ...f, fullName: v }))} />
        <Field label="Email" value={form.email} onChangeText={(v) => setForm((f) => ({ ...f, email: v }))} keyboardType="email-address" autoCapitalize="none" />
        <Field label="Nomor telepon" value={form.phoneNumber} onChangeText={(v) => setForm((f) => ({ ...f, phoneNumber: v }))} keyboardType="phone-pad" />
        {err ? <ErrorBox message={err} /> : null}
        <Button title="Simpan perubahan" onPress={save} loading={saving} />
      </Sheet>
    </Screen>
  );
}

function MenuRow({
  icon, accent, label, sub, onPress, border,
}: {
  icon: IoniconName;
  accent: AccentName;
  label: string;
  sub?: string;
  onPress?: () => void;
  border?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.menuRow, border && styles.rowBorder, pressed && onPress ? { opacity: 0.6 } : null]}
    >
      <View style={[styles.menuIcon, { backgroundColor: accents[accent].bg }]}>
        <Ionicons name={icon} size={18} color={accents[accent].fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuLabel}>{label}</Text>
        {sub ? <Text style={styles.menuSub} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={19} color={colors.faint} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 20, fontWeight: "800", color: colors.ink, letterSpacing: -0.5, marginTop: spacing.sm, marginBottom: spacing.lg },

  profileCard: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 18, padding: 18,
  },
  avatar: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.white, fontSize: 21, fontWeight: "800" },
  name: { fontSize: 16, fontWeight: "800", color: colors.ink },
  handle: { fontSize: 12, color: colors.muted, marginTop: 1 },
  verified: {
    flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start",
    backgroundColor: accents.orange.bg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill, marginTop: 5,
  },
  verifiedText: { fontSize: 10.5, fontWeight: "700", color: colors.primaryDark },

  card: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 18, paddingHorizontal: 16, marginTop: spacing.lg,
  },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13 },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  menuIcon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  menuLabel: { fontSize: 13, fontWeight: "700", color: colors.ink },
  menuSub: { fontSize: 11, color: colors.muted, marginTop: 1 },

  logout: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9,
    height: 48, borderRadius: radius.md, borderWidth: 1.5, borderColor: "#f4c9c0",
    backgroundColor: colors.surface, marginTop: spacing.lg,
  },
  logoutText: { fontSize: 13.5, fontWeight: "700", color: colors.danger },
});
