/* ATOMS — primitive UI terkecil. Satu unit mandiri, TIDAK menyusun atom/molekul/
   organism lain, dipakai ulang di semua tempat. Tidak ada state/effect (murni
   presentational) → boleh dipakai di Server Component maupun Client. */

/* ---------- Material Symbol icon ---------- */
export function Icon({
  name,
  size = 20,
  color,
  style,
  className,
}: {
  name: string;
  size?: number;
  color?: string;
  style?: React.CSSProperties;
  className?: string;
}) {
  return (
    <span className={`ms ${className ?? ""}`} style={{ fontSize: size, color, ...style }}>
      {name}
    </span>
  );
}
