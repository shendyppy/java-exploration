// Donut chart pengeluaran per kategori (Insights). Meniru donut prototype:
// ring track + segmen berwarna per kategori (strokeDasharray/offset), label total
// di tengah. Murni presentational — data & warna dihitung pemanggil.
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { colors } from "../lib/theme";

export type DonutSegment = { key: string; value: number; color: string };

const R = 45; // radius (viewBox 120)
const STROKE = 15;
const C = 2 * Math.PI * R; // keliling ≈ 282.74

export function DonutChart({
  segments,
  size = 132,
  centerTop,
  centerMain,
}: {
  segments: DonutSegment[];
  size?: number;
  centerTop?: string;
  centerMain?: string;
}) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  let acc = 0;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <G rotation={-90} origin="60, 60">
          <Circle cx={60} cy={60} r={R} fill="none" stroke={colors.track} strokeWidth={STROKE} />
          {total > 0 &&
            segments.map((s) => {
              const frac = s.value / total;
              const dash = frac * C;
              const seg = (
                <Circle
                  key={s.key}
                  cx={60}
                  cy={60}
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={STROKE}
                  strokeDasharray={`${dash} ${C - dash}`}
                  strokeDashoffset={-acc * C}
                  strokeLinecap="butt"
                />
              );
              acc += frac;
              return seg;
            })}
        </G>
      </Svg>
      <View style={styles.center} pointerEvents="none">
        {centerTop ? <Text style={styles.centerTop}>{centerTop}</Text> : null}
        {centerMain ? <Text style={styles.centerMain}>{centerMain}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  centerTop: { fontSize: 10, color: colors.muted },
  centerMain: { fontSize: 16, fontWeight: "800", color: colors.ink, letterSpacing: -0.4 },
});
