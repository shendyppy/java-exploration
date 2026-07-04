/* ============================================================
   ATOMS — primitive UI terkecil.
   Kriteria inklusi: satu unit mandiri, TIDAK menyusun atom/molekul/
   organism lain, dipakai ulang di semua tempat. Tidak ada state/effect
   (murni presentational) → boleh dipakai di Server Component maupun Client.

   Layering satu-arah: atoms ← molecules ← organisms. Jangan import silang.
   ============================================================ */

/* ---------- Material Symbol icon ---------- */
export function Icon({ name, size = 20, color, style, className }: {
  name: string;
  size?: number;
  color?: string;
  style?: React.CSSProperties;
  className?: string;
}) {
  return <span className={`ms ${className ?? ""}`} style={{ fontSize: size, color, ...style }}>{name}</span>;
}

/* ---------- Spinner ---------- */
export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <span
      aria-hidden
      style={{
        width: size, height: size,
        border: "2px solid currentColor", borderTopColor: "transparent",
        borderRadius: "50%", display: "inline-block",
        animation: "spin .7s linear infinite",
      }}
    />
  );
}

/* ---------- Skeleton ---------- */
export function Skeleton({ h = 16, w = "100%", style }: { h?: number; w?: number | string; style?: React.CSSProperties }) {
  return <div className="skeleton" style={{ height: h, width: w, ...style }} />;
}

/* ---------- Card (surface) ----------
   Wrapper tipis atas `.card`. Mempermudah komposisi molekul (Panel) dan
   memberi titik tunggal bila mau menambah behavior (mis. hover/interactive). */
export function Card({ className, style, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`card ${className ?? ""}`} style={style} {...rest}>
      {children}
    </div>
  );
}
