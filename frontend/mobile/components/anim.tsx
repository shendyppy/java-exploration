// Primitif animasi ringan pakai RN Animated (tanpa reanimated → aman di Expo Go).
// Selaras "Spesifikasi Animasi" prototype: screenIn 250ms decelerate, press 0.97,
// success pop overshoot, scanline loop.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View, StyleProp, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../lib/theme";

const DECEL = Easing.out(Easing.cubic);

/** Masuk layar/section: fade 0→1 + slide-up. */
export function FadeSlideIn({
  children,
  delay = 0,
  offset = 14,
  duration = 250,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  offset?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration, delay, easing: DECEL, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, delay, duration]);
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

/** Tombol/kartu dengan feedback tekan: scale turun lalu spring balik. */
export function PressableScale({
  children,
  style,
  onPress,
  onLongPress,
  disabled,
  hitSlop,
  scaleTo = 0.97,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  hitSlop?: number;
  scaleTo?: number;
}) {
  const s = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => Animated.timing(s, { toValue: scaleTo, duration: 100, useNativeDriver: true }).start()}
      onPressOut={() => Animated.spring(s, { toValue: 1, useNativeDriver: true, damping: 15, stiffness: 300, mass: 0.6 }).start()}
    >
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Momen selebrasi (bayar/transfer sukses): scale 0.7→1.08→1 + fade. */
export function Pop({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useRef(new Animated.Value(0.7)).current;
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(o, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(s, { toValue: 1.08, duration: 300, easing: DECEL, useNativeDriver: true }),
        Animated.spring(s, { toValue: 1, damping: 12, stiffness: 180, mass: 0.9, useNativeDriver: true }),
      ]),
    ]).start();
  }, [s, o]);
  return <Animated.View style={[style, { opacity: o, transform: [{ scale: s }] }]}>{children}</Animated.View>;
}

/** Garis pemindai QRIS: bergerak atas↔bawah sepanjang `travel` px, loop. */
export function Scanline({ travel, color = "#F97316" }: { travel: number; color?: string }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(y, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [y]);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: "8%",
        right: "8%",
        height: 3,
        borderRadius: 3,
        backgroundColor: color,
        shadowColor: color,
        shadowOpacity: 0.9,
        shadowRadius: 8,
        transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, travel] }) }],
      }}
    />
  );
}

/** Progress bar Pocket/insight: isi 0→pct dari kiri (600ms decelerate), gradian oranye. */
export function FillBar({
  pct,
  height = 7,
  from = "#FB923C",
  to = "#EA580C",
  track = "#F3EADC",
  radius = 100,
  delay = 0,
  duration = 600,
  style,
}: {
  pct: number;
  height?: number;
  from?: string;
  to?: string;
  track?: string;
  radius?: number;
  delay?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const w = useRef(new Animated.Value(0)).current;
  const pctNum = Math.max(0, Math.min(100, Number(pct) || 0));
  useEffect(() => {
    const a = Animated.timing(w, { toValue: pctNum, duration, delay, easing: DECEL, useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [w, pctNum, duration, delay]);
  return (
    <View style={[{ height, backgroundColor: track, borderRadius: radius, overflow: "hidden" }, style]}>
      <Animated.View
        style={{
          height,
          borderRadius: radius,
          overflow: "hidden",
          width: w.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] }),
        }}
      >
        <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} colors={[from, to]} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

/** Riak di belakang ikon sukses: scale .9→1.6 + fade, loop 1400ms. */
export function Ripple({
  size = 84,
  color = "#16A34A",
  style,
}: {
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useRef(new Animated.Value(0.9)).current;
  const o = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.parallel([
        Animated.timing(s, { toValue: 1.6, duration: 1400, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(o, { toValue: 0, duration: 1400, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [s, o]);
  return (
    <Animated.View
      style={[
        { position: "absolute", width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: o, transform: [{ scale: s }] },
        style,
      ]}
    />
  );
}

/** State toast ringan: { msg, show }. show(m) → tampil 2.6d lalu hilang otomatis. */
export function useToast() {
  const [msg, setMsg] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = useCallback((m: string, ms = 2600) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(""), ms);
  }, []);
  return { msg, show };
}

/** Render toast (posisi bawah, di atas tab bar). Pasangkan dgn useToast(). */
export function Toast({ msg }: { msg: string }) {
  const o = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(12)).current;
  useEffect(() => {
    if (!msg) return;
    o.setValue(0);
    y.setValue(12);
    Animated.parallel([
      Animated.timing(o, { toValue: 1, duration: 300, easing: DECEL, useNativeDriver: true }),
      Animated.timing(y, { toValue: 0, duration: 300, easing: DECEL, useNativeDriver: true }),
    ]).start();
  }, [msg, o, y]);
  if (!msg) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: "absolute", bottom: 104, left: 0, right: 0, alignItems: "center", opacity: o, transform: [{ translateY: y }], zIndex: 60, elevation: 60 }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: colors.dark,
          paddingHorizontal: 18,
          paddingVertical: 10,
          borderRadius: 12,
          shadowColor: "#000",
          shadowOpacity: 0.3,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
        }}
      >
        <Ionicons name="information-circle" size={17} color="#FDBA74" />
        <Text style={{ color: colors.white, fontWeight: "600", fontSize: 12 }}>{msg}</Text>
      </View>
    </Animated.View>
  );
}
