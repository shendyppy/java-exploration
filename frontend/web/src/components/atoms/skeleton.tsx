/* ---------- Skeleton ----------
   API lama dipertahankan (h/w/style) + efek shimmer via kelas .skeleton di
   globals.css. Jangan diganti langsung dgn ui/skeleton (API berubah → memutus
   pemanggil lama). */
export function Skeleton({
  h = 16,
  w = "100%",
  style,
}: {
  h?: number;
  w?: number | string;
  style?: React.CSSProperties;
}) {
  return <div className="skeleton" style={{ height: h, width: w, ...style }} />;
}
