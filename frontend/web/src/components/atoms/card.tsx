/* ---------- Card (surface) ----------
   Wrapper tipis atas `.card`. Mempermudah komposisi molekul (Panel) dan
   memberi titik tunggal bila mau menambah behavior (mis. hover/interactive). */
export function Card({
  className,
  style,
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`card ${className ?? ""}`} style={style} {...rest}>
      {children}
    </div>
  );
}
