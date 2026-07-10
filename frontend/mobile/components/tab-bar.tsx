// Bottom tab bar Nabunk (kustom) — sesuai desain: Beranda · Pocket · [QRIS] · Riwayat · Profil.
// Tombol QRIS di tengah menonjol (elevated FAB gradient) dan mendorong ke layar /qris.
import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { colors } from "../lib/theme";
import { PressableScale } from "./anim";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

const META: Record<string, { label: string; icon: IoniconName }> = {
  index: { label: "Beranda", icon: "grid" },
  pocket: { label: "Pocket", icon: "wallet" },
  riwayat: { label: "Riwayat", icon: "receipt" },
  profile: { label: "Profil", icon: "person" },
};

export function NabunkTabBar({ state, navigation }: BottomTabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const tabs = state.routes.map((route, index) => ({ route, index }));
  const left = tabs.filter((t) => t.route.name === "index" || t.route.name === "pocket");
  const right = tabs.filter((t) => t.route.name === "riwayat" || t.route.name === "profile");

  const renderTab = ({ route, index }: { route: (typeof state.routes)[number]; index: number }) => {
    const focused = state.index === index;
    const meta = META[route.name] ?? { label: route.name, icon: "ellipse" as IoniconName };
    const color = focused ? colors.primaryHover : colors.faint;
    const iconName = (focused ? meta.icon : `${meta.icon}-outline`) as IoniconName;
    const onPress = () => {
      const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
    };
    return (
      <Pressable key={route.key} style={styles.tab} onPress={onPress} hitSlop={6}>
        <Ionicons name={iconName} size={23} color={color} />
        <Text style={[styles.label, { color }]}>{meta.label}</Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 10) + 6 }]}>
      {left.map(renderTab)}

      <PressableScale style={styles.fabWrap} onPress={() => router.push("/qris")} hitSlop={6} scaleTo={0.9}>
        <LinearGradient
          colors={[colors.heroFrom, colors.primaryHover]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.fab}
        >
          <Ionicons name="qr-code" size={25} color={colors.white} />
        </LinearGradient>
        <Text style={styles.fabLabel}>QRIS</Text>
      </PressableScale>

      {right.map(renderTab)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    paddingHorizontal: 10,
  },
  tab: { flex: 1, alignItems: "center", gap: 3, paddingVertical: 4 },
  label: { fontSize: 10, fontWeight: "700" },
  fabWrap: { flex: 1, alignItems: "center", marginTop: -26 },
  fab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: colors.bg,
    shadowColor: colors.primary,
    shadowOpacity: 0.55,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  fabLabel: { fontSize: 10, fontWeight: "700", color: colors.faint, marginTop: 3 },
});
