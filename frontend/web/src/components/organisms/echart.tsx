"use client";
import dynamic from "next/dynamic";
import type { CSSProperties } from "react";
import type { EChartsOption } from "echarts";

/* ---------- EChart ----------
   Pembungkus tipis echarts-for-react. Di-load via next/dynamic dengan ssr:false
   KARENA echarts menyentuh `window`/DOM saat inisialisasi — kalau ikut SSR akan
   error "window is not defined". notMerge dipakai supaya saat `option` berubah
   (mis. tenor deposito berganti → jumlah titik sumbu-x berkurang) seri lama tidak
   tersisa/ter-merge. Reusable untuk chart lain ke depan. */
const ReactECharts = dynamic(() => import("echarts-for-react"), { ssr: false });

export function EChart({
  option,
  style,
  className,
}: {
  option: EChartsOption;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <ReactECharts
      option={option}
      notMerge
      lazyUpdate
      style={{ height: 300, width: "100%", ...style }}
      className={className}
    />
  );
}
