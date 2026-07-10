/**
 * Komponen UI Nabunk (mobile). Set primitif kecil yang dipakai di semua screen —
 * setara "atoms/molecules" di web, tapi disesuaikan React Native.
 */
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TextInputProps,
  ViewStyle,
  StyleProp,
  TextStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, cardShadow, buttonShadow } from "../lib/theme";
import { groupIDR } from "../lib/money";
import { FadeSlideIn } from "./anim";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

/* ---------------- Icon ---------------- */
export function Icon({
  name,
  size = 22,
  color = colors.ink,
  style,
}: {
  name: IoniconName;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  return <Ionicons name={name} size={size} color={color} style={style} />;
}

/* ---------------- Text helpers ---------------- */
export function H1({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.h1, style]}>{children}</Text>;
}
export function H2({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.h2, style]}>{children}</Text>;
}
export function Muted({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}
export function Body({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}

/* ---------------- Screen wrapper ---------------- */
export function Screen({
  children,
  scroll = true,
  padded = true,
  refreshing,
  onRefresh,
  edges = ["top"],
  style,
  animated = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: ("top" | "bottom" | "left" | "right")[];
  style?: StyleProp<ViewStyle>;
  animated?: boolean;
}) {
  const body = <View style={[padded && styles.screenPad, style]}>{children}</View>;
  const inner = animated ? <FadeSlideIn>{body}</FadeSlideIn> : body;
  return (
    <SafeAreaView style={styles.screen} edges={edges}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
            ) : undefined
          }
        >
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

/* ---------------- Card ---------------- */
export function Card({
  children,
  style,
  soft = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  soft?: boolean;
}) {
  return (
    <View style={[styles.card, soft && styles.cardSoft, style]}>{children}</View>
  );
}

/* ---------------- Button ---------------- */
type ButtonVariant = "primary" | "outline" | "ghost" | "danger" | "dangerOutline";
export function Button({
  title,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: IoniconName;
  style?: StyleProp<ViewStyle>;
}) {
  const isPrimary = variant === "primary";
  const isDanger = variant === "danger";
  const isOutline = variant === "outline";
  const isDangerOutline = variant === "dangerOutline";
  const bg = isPrimary
    ? colors.primary
    : isDanger
      ? colors.danger
      : isOutline || isDangerOutline
        ? colors.surface
        : "transparent";
  const fg =
    isPrimary || isDanger
      ? colors.white
      : isOutline
        ? colors.ink
        : isDangerOutline
          ? colors.dangerInk
          : colors.primary;
  const blocked = disabled || loading;
  return (
    <Pressable
      onPress={blocked ? undefined : onPress}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg },
        (isOutline || isDangerOutline) && styles.btnOutline,
        isDangerOutline && { borderColor: colors.dangerSoftBorder },
        isPrimary && !blocked && buttonShadow,
        blocked && styles.btnDisabled,
        pressed && !blocked && styles.btnPressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.btnRow}>
          {icon ? <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
          <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

/* ---------------- Field (labeled input) ---------------- */
export function Field({
  label,
  error,
  hint,
  right,
  containerStyle,
  ...props
}: {
  label?: string;
  error?: string | null;
  hint?: string;
  right?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
} & TextInputProps) {
  return (
    <View style={[styles.field, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputWrap, error ? styles.inputError : null]}>
        <TextInput
          placeholderTextColor={colors.faint}
          style={styles.input}
          {...props}
        />
        {right}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

/* ---------------- MoneyInput (nominal Rp + separator + preset) ---------------- */
export function MoneyInput({
  value,
  onChangeText,
  placeholder = "0",
  label,
  error,
  hint,
  presets,
  onPreset,
  fontSize = 24,
  height = 56,
  prefixSize = 16,
  containerStyle,
  ...rest
}: {
  value: string;
  onChangeText: (raw: string) => void;
  placeholder?: string;
  label?: string;
  error?: string | null;
  hint?: string;
  presets?: { label: string; value: string }[];
  onPreset?: (value: string) => void;
  fontSize?: number;
  height?: number;
  prefixSize?: number;
  containerStyle?: StyleProp<ViewStyle>;
} & Omit<TextInputProps, "value" | "onChangeText">) {
  const [focused, setFocused] = useState(false);
  const display = groupIDR(value);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.borderInput;
  return (
    <View style={containerStyle}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.moneyRing, focused && styles.moneyRingOn]}>
        <View style={[styles.moneyWrap, { height, borderColor }]}>
          <Text style={[styles.moneyPrefix, { fontSize: prefixSize }]}>Rp</Text>
          <TextInput
            value={display}
            onChangeText={(t) => onChangeText(t.replace(/\D/g, ""))}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={placeholder}
            placeholderTextColor={colors.faint}
            keyboardType="number-pad"
            style={[styles.moneyInput, { fontSize, height }]}
            {...rest}
          />
        </View>
      </View>
      {presets && presets.length ? (
        <View style={styles.presetRow}>
          {presets.map((p) => (
            <Pressable key={p.label} onPress={() => onPreset?.(p.value)} style={styles.preset}>
              <Text style={styles.presetText}>{p.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {error ? <Text style={styles.errorText}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

/* ---------------- Pill / Badge ---------------- */
export function Pill({
  label,
  tone = "neutral",
  style,
}: {
  label: string;
  tone?: "neutral" | "success" | "danger" | "primary" | "amber";
  style?: StyleProp<ViewStyle>;
}) {
  const map: Record<string, { bg: string; fg: string }> = {
    neutral: { bg: colors.surfaceSoft, fg: colors.muted2 },
    success: { bg: colors.successSoft, fg: colors.success },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    primary: { bg: colors.primarySoft, fg: colors.primaryDark },
    amber: { bg: "#fdf1dd", fg: "#b4761b" },
  };
  const c = map[tone];
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }, style]}>
      <Text style={[styles.pillText, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

/* ---------------- Section header ---------------- */
export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---------------- Row (list item) ---------------- */
export function Row({
  icon,
  iconBg = colors.primarySoft,
  iconColor = colors.primary,
  title,
  subtitle,
  right,
  onPress,
  style,
}: {
  icon?: IoniconName;
  iconBg?: string;
  iconColor?: string;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const content = (
    <View style={[styles.row, style]}>
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
          <Ionicons name={icon} size={20} color={iconColor} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.6 }}>
      {content}
    </Pressable>
  ) : (
    content
  );
}

/* ---------------- Empty / Loader / ErrorBox ---------------- */
export function EmptyState({ icon = "file-tray-outline", text }: { icon?: IoniconName; text: string }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={40} color={colors.faint} />
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

export function Loader({ label }: { label?: string }) {
  return (
    <View style={styles.loader}>
      <ActivityIndicator color={colors.primary} size="large" />
      {label ? <Text style={styles.loaderText}>{label}</Text> : null}
    </View>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <View style={styles.errorBox}>
      <Ionicons name="alert-circle" size={18} color={colors.danger} />
      <Text style={styles.errorBoxText}>{message}</Text>
    </View>
  );
}

/* ---------------- Divider ---------------- */
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  screenPad: { paddingHorizontal: spacing.lg },
  scrollContent: { paddingBottom: 40 },

  h1: { fontSize: 24, fontWeight: "800", color: colors.ink, letterSpacing: -0.5 },
  h2: { fontSize: 18, fontWeight: "700", color: colors.ink },
  body: { fontSize: 15, color: colors.ink },
  muted: { fontSize: 13, color: colors.muted },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...cardShadow,
  },
  cardSoft: { backgroundColor: colors.surfaceSoft, ...cardShadow, shadowOpacity: 0 },

  btn: {
    height: 52,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  btnOutline: { borderWidth: 1.5, borderColor: colors.borderInput },
  btnDisabled: { opacity: 0.5 },
  btnPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  btnRow: { flexDirection: "row", alignItems: "center" },
  btnText: { fontSize: 16, fontWeight: "700" },

  field: { marginBottom: spacing.lg },
  label: { fontSize: 13, fontWeight: "600", color: colors.muted2, marginBottom: 6 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.borderInput,
    borderRadius: radius.md,
    paddingHorizontal: 14,
  },
  inputError: { borderColor: colors.danger },
  input: { flex: 1, height: 50, fontSize: 16, color: colors.ink },
  errorText: { color: colors.danger, fontSize: 12, marginTop: 5 },
  hint: { color: colors.muted, fontSize: 12, marginTop: 5 },

  moneyRing: { padding: 4, borderRadius: radius.md + 4, backgroundColor: "transparent" },
  moneyRingOn: { backgroundColor: "rgba(249,115,22,0.13)" },
  moneyWrap: {
    borderWidth: 1.5,
    borderColor: colors.borderInput,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  moneyPrefix: { fontWeight: "700", color: colors.faint, marginRight: 8 },
  moneyInput: {
    flex: 1,
    fontWeight: "800",
    color: colors.ink,
    fontVariant: ["tabular-nums"],
    paddingVertical: 0,
  },
  presetRow: { flexDirection: "row", gap: 7, marginTop: 12 },
  preset: {
    flex: 1,
    height: 34,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.borderInput,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  presetText: { fontSize: 11.5, fontWeight: "600", color: colors.muted2 },

  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: "flex-start" },
  pillText: { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.3 },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
    marginTop: spacing.xl,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: colors.ink },
  sectionAction: { fontSize: 13, fontWeight: "600", color: colors.primary },

  row: { flexDirection: "row", alignItems: "center", paddingVertical: 10, gap: 12 },
  rowIcon: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  rowSubtitle: { fontSize: 12.5, color: colors.muted, marginTop: 2 },

  empty: { alignItems: "center", justifyContent: "center", paddingVertical: 36, gap: 10 },
  emptyText: { color: colors.muted, fontSize: 14, textAlign: "center" },

  loader: { alignItems: "center", justifyContent: "center", paddingVertical: 48, gap: 12 },
  loaderText: { color: colors.muted, fontSize: 14 },

  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: 12,
    marginVertical: 8,
  },
  errorBoxText: { color: colors.danger, fontSize: 13, flex: 1 },

  divider: { height: 1, backgroundColor: colors.line, marginVertical: 4 },
});
