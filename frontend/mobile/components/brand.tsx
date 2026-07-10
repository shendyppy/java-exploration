// Elemen brand Nabunk: logo mark (badge oranye + n putih) & gradient hero.
import React from "react";
import { View, Text, Image, StyleSheet, StyleProp, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, radius } from "../lib/theme";
import { brand } from "../lib/brand";

const LOGO = require("../assets/icon.png");

export function BrandMark({ size = 44, radius: r }: { size?: number; radius?: number }) {
  return (
    <Image
      source={LOGO}
      style={{ width: size, height: size, borderRadius: r ?? size * 0.28 }}
    />
  );
}

export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <View style={styles.wordmarkWrap}>
      <Text style={[styles.wordmark, { color: light ? colors.white : colors.ink }]}>
        {brand.name}
      </Text>
      <Text style={[styles.tagline, { color: light ? "rgba(255,255,255,0.85)" : colors.muted }]}>
        {brand.tagline}
      </Text>
    </View>
  );
}

/** Panel gradient hero (dipakai di auth & kartu saldo). */
export function Hero({
  children,
  style,
  rounded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  rounded?: boolean;
}) {
  return (
    <LinearGradient
      colors={[colors.heroFrom, colors.heroMid, colors.heroTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[rounded && { borderRadius: radius.xl }, style]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wordmarkWrap: { justifyContent: "center" },
  wordmark: { fontSize: 22, fontWeight: "800", letterSpacing: -0.5, textTransform: "lowercase" },
  tagline: { fontSize: 12, fontWeight: "600", marginTop: -2 },
});
