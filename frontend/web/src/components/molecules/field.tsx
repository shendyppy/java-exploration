/* MOLECULES — komposisi kecil dari atoms (2–4 unit) yang membentuk satu fungsi
   UI koheren. Boleh ber-state ringan. Mengimpor HANYA dari atoms (tidak dari
   organisms). */

/* ---------- Field wrapper ---------- */
export function Field({
  label,
  error,
  hint,
  children,
}: {
  label?: string;
  error?: string | null;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      {label && <label className="label">{label}</label>}
      {children}
      {error ? (
        <span className="field-error">{error}</span>
      ) : hint ? (
        <span className="field-hint">{hint}</span>
      ) : null}
    </div>
  );
}
