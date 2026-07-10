// Tab Profil. Info akun, edit profil (PUT /api/users/me → token baru), dan keluar.
import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, Alert as RNAlert } from "react-native";
import { useRouter } from "expo-router";
import { api } from "../../lib/api";
import { useSession, SessionUser } from "../../lib/session";
import { formatDate, initials } from "../../lib/format";
import { brand } from "../../lib/brand";
import { colors, spacing } from "../../lib/theme";
import { Screen, Card, Button, Field, ErrorBox, Row, Divider } from "../../components/ui";
import { Sheet } from "../../components/sheet";

type UpdateResponse = { accessToken: string; refreshToken: string; user: SessionUser };

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut, signIn } = useSession();
  const [joinedAt, setJoinedAt] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", phoneNumber: "" });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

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
      // Token baru diterbitkan (mis. email berubah) → simpan ulang sesi.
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

  return (
    <Screen>
      <Text style={styles.h1}>Profil</Text>

      <Card style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(user?.fullName)}</Text>
        </View>
        <Text style={styles.name}>{user?.fullName}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <Button title="Edit profil" icon="create-outline" variant="outline" onPress={openEdit} style={{ marginTop: spacing.lg, alignSelf: "stretch" }} />
      </Card>

      <Card style={{ marginTop: spacing.lg }}>
        <Row icon="call-outline" title="Nomor telepon" subtitle={user?.phoneNumber} />
        <Divider />
        <Row icon="shield-checkmark-outline" title="Peran akun" subtitle={user?.role ?? "-"} />
        <Divider />
        <Row icon="calendar-outline" title="Bergabung" subtitle={joinedAt ? formatDate(joinedAt) : "-"} />
      </Card>

      <Card style={{ marginTop: spacing.lg }}>
        <Row icon="help-circle-outline" title="Bantuan" subtitle={brand.supportEmail} />
        <Divider />
        <Row icon="information-circle-outline" title="Tentang" subtitle={`${brand.displayName} · v1.0.0`} />
      </Card>

      <Button title="Keluar" icon="log-out-outline" variant="danger" onPress={confirmLogout} style={{ marginTop: spacing.xl }} />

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

const styles = StyleSheet.create({
  h1: { fontSize: 26, fontWeight: "800", color: colors.ink, letterSpacing: -0.5, marginTop: spacing.sm, marginBottom: spacing.lg },
  profileCard: { alignItems: "center" },
  avatar: {
    width: 76, height: 76, borderRadius: 999, backgroundColor: colors.primarySoft,
    alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.primarySoftBorder,
  },
  avatarText: { fontSize: 26, fontWeight: "800", color: colors.primaryDark },
  name: { fontSize: 20, fontWeight: "800", color: colors.ink, marginTop: spacing.md },
  email: { fontSize: 14, color: colors.muted, marginTop: 2 },
});
