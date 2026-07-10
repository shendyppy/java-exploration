// Daftar notifikasi (persisted) + update real-time via SSE (NotificationsProvider).
// Saat dibuka, semua ditandai dibaca.
import { useEffect } from "react";
import { View, Text, StyleSheet, FlatList } from "react-native";
import { useNotifications, NotificationItem } from "../lib/notifications";
import { formatDateTime } from "../lib/format";
import { colors, spacing } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { Row, Divider, EmptyState } from "../components/ui";
import { Ionicons } from "@expo/vector-icons";

const META: Record<string, { icon: React.ComponentProps<typeof Ionicons>["name"]; bg: string; color: string }> = {
  TRANSFER_IN: { icon: "arrow-down", bg: colors.successSoft, color: colors.success },
  TRANSFER_OUT: { icon: "arrow-up", bg: colors.primarySoft, color: colors.primary },
  ACCOUNT: { icon: "person-circle", bg: colors.surfaceSoft, color: colors.muted2 },
  SECURITY: { icon: "shield-checkmark", bg: colors.dangerSoft, color: colors.danger },
  WELCOME: { icon: "sparkles", bg: colors.primarySoft, color: colors.primary },
};

export default function NotificationsScreen() {
  const { items, refresh, markAllRead } = useNotifications();

  useEffect(() => {
    refresh().then(markAllRead);
  }, [refresh, markAllRead]);

  return (
    <View style={styles.container}>
      <AppHeader title="Notifikasi" />
      <FlatList
        data={items}
        keyExtractor={(n: NotificationItem) => String(n.id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <Divider />}
        ListEmptyComponent={<EmptyState icon="notifications-outline" text="Belum ada notifikasi." />}
        renderItem={({ item }) => {
          const m = META[item.category] ?? META.ACCOUNT;
          return (
            <View style={!item.read ? styles.unread : undefined}>
              <Row
                icon={m.icon}
                iconBg={m.bg}
                iconColor={m.color}
                title={item.title}
                subtitle={item.body ?? undefined}
                right={<Text style={styles.time}>{formatDateTime(item.createdAt)}</Text>}
              />
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: spacing.lg, paddingBottom: 40, flexGrow: 1 },
  unread: { backgroundColor: colors.primarySoft, borderRadius: 12, marginHorizontal: -8, paddingHorizontal: 8 },
  time: { fontSize: 11, color: colors.muted, maxWidth: 80, textAlign: "right" },
});
