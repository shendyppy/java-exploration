// Daftar notifikasi (persisted) + update real-time via SSE (NotificationsProvider).
// Dikelompokkan per hari (Hari Ini / Kemarin / tanggal). Baris aksi di atas list
// menampilkan status "N belum dibaca" + tombol "Tandai dibaca" (tidak lagi otomatis
// saat dibuka). Ikon/warna diturunkan dari kategori + kata kunci judul/isi (pola
// sama seperti lib/txn.ts).
import { useEffect, useMemo } from "react";
import { View, Text, StyleSheet, SectionList, Pressable } from "react-native";
import { useNotifications, NotificationItem } from "../lib/notifications";
import { dayLabel, timeLabel } from "../lib/format";
import { colors, spacing } from "../lib/theme";
import { AppHeader } from "../components/nav";
import { EmptyState } from "../components/ui";
import { FadeSlideIn } from "../components/anim";
import { Ionicons } from "@expo/vector-icons";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];
type Visual = { icon: IoniconName; bg: string; color: string };

const tint = (icon: IoniconName, a: { fg: string; bg: string }): Visual => ({
  icon,
  bg: a.bg,
  color: a.fg,
});
const A = {
  green: { fg: "#16a34a", bg: "#e9f6ec" },
  orange: { fg: "#ea580c", bg: "#fef0e3" },
  violet: { fg: "#7c5cf6", bg: "#f0edfc" },
  amber: { fg: "#e8a33d", bg: "#fdf2e3" },
  blue: { fg: "#3b82f6", bg: "#eaf1fe" },
  coral: { fg: "#de3b2b", bg: "#fdecea" },
  neutral: { fg: "#5c4f3e", bg: "#f3eadc" },
};

/** Padanan visual notifikasi: kata kunci judul/isi dulu, lalu fallback kategori. */
function notifVisual(n: NotificationItem): Visual {
  const s = `${n.title} ${n.body ?? ""}`.toLowerCase();
  if (/qris|qr code/.test(s)) return tint("qr-code", A.violet);
  if (/auto.?save|pocket|tabungan|nabung/.test(s))
    return tint("wallet", A.orange);
  if (/gaji|salary|bonus|payroll/.test(s)) return tint("cash", A.green);
  if (/patungan|split|grup/.test(s)) return tint("people", A.blue);
  if (/tagihan|listrik|pln|bpjs|internet|jatuh tempo/.test(s))
    return tint("flash", A.amber);
  switch (n.category) {
    case "TRANSFER_IN":
      return tint("arrow-down-circle", A.green);
    case "TRANSFER_OUT":
      return tint("arrow-up-circle", A.orange);
    case "SECURITY":
      return tint("shield-checkmark", A.coral);
    case "WELCOME":
      return tint("sparkles", A.orange);
    default:
      return tint("notifications", A.neutral);
  }
}

export default function NotificationsScreen() {
  const { items, refresh, markAllRead } = useNotifications();

  // Muat ulang saat dibuka; JANGAN auto-mark — biar user tekan "Tandai dibaca".
  useEffect(() => {
    refresh();
  }, [refresh]);

  const unread = items.filter((n) => !n.read).length;

  const sections = useMemo(() => {
    const map = new Map<string, NotificationItem[]>();
    for (const n of items) {
      const label = dayLabel(n.createdAt);
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(n);
    }
    return Array.from(map, ([title, data]) => ({ title, data }));
  }, [items]);

  return (
    <View style={styles.container}>
      <AppHeader title="Notifikasi" />
      <SectionList
        sections={sections}
        keyExtractor={(n) => String(n.id)}
        contentContainerStyle={styles.list}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          items.length > 0 ? (
            <View style={styles.actionBar}>
              {unread > 0 ? (
                <View style={styles.unreadPill}>
                  <View style={styles.unreadDot} />
                  <Text style={styles.unreadText}>{unread} belum dibaca</Text>
                </View>
              ) : (
                <View style={styles.readInfo}>
                  <Ionicons name="checkmark-done" size={15} color={colors.success} />
                  <Text style={styles.readInfoText}>Semua sudah dibaca</Text>
                </View>
              )}
              {unread > 0 ? (
                <Pressable onPress={markAllRead} hitSlop={8} style={styles.markBtn}>
                  <Ionicons name="checkmark-done" size={15} color={colors.primaryHover} />
                  <Text style={styles.markBtnText}>Tandai dibaca</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null
        }
        ListEmptyComponent={
          <EmptyState
            icon="notifications-outline"
            text="Belum ada notifikasi."
          />
        }
        renderSectionHeader={({ section }) => (
          <Text style={styles.groupLabel}>{section.title}</Text>
        )}
        renderItem={({ item, index }) => {
          const v = notifVisual(item);
          return (
            <FadeSlideIn
              delay={Math.min(index, 8) * 45}
              duration={280}
              style={styles.itemWrap}
            >
              <View style={[styles.card, !item.read && styles.cardUnread]}>
                <View style={[styles.icon, { backgroundColor: v.bg }]}>
                  <Ionicons name={v.icon} size={20} color={v.color} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.title} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.time}>{timeLabel(item.createdAt)}</Text>
                  </View>
                  {item.body ? (
                    <Text style={styles.body} numberOfLines={3}>
                      {item.body}
                    </Text>
                  ) : null}
                </View>
                {!item.read ? <View style={styles.dot} /> : null}
              </View>
            </FadeSlideIn>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: spacing.lg, paddingBottom: 40 },

  actionBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  unreadPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  unreadDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  unreadText: { fontSize: 11.5, fontWeight: "700", color: colors.primaryDark },
  readInfo: { flexDirection: "row", alignItems: "center", gap: 5 },
  readInfoText: { fontSize: 12, color: colors.muted },
  markBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  markBtnText: { fontSize: 12, fontWeight: "700", color: colors.primaryHover },

  groupLabel: {
    fontSize: 11.5,
    fontWeight: "700",
    color: colors.muted,
    letterSpacing: 0.3,
    marginTop: spacing.md,
    marginBottom: 8,
    marginLeft: 2,
  },

  itemWrap: { marginBottom: 8 },
  card: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 15,
    padding: 13,
    alignItems: "flex-start",
  },
  cardUnread: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primarySoftBorder,
  },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: { flex: 1, fontSize: 12.5, fontWeight: "700", color: colors.ink },
  time: { fontSize: 10, color: colors.faint },
  body: { fontSize: 11.5, color: colors.muted2, marginTop: 2, lineHeight: 17 },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.coral,
    marginTop: 4,
  },
});
