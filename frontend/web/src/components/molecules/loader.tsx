/* ---------- Loader ---------- */
import { Spinner } from "@/components/atoms";

type LoaderProps = {
  /** Teks loading. Default "Memuat…". */
  label?: string;
  /** Tampilkan Spinner di depan teks. */
  spinner?: boolean;
  /** Pusatkan di seluruh viewport (fallback page-level). */
  fullScreen?: boolean;
  /** Pakai warna muted. Default true. */
  muted?: boolean;
};

/**
 * Indikator loading reusable. Menggantikan duplikasi `<span className="muted">Memuat…</span>`.
 *
 * - inline (default) → `<span className="muted">Memuat…</span>`
 * - `fullScreen` → dibungkus div full-viewport terpusat (untuk fallback page-level)
 * - `spinner` → tambahkan Spinner di depan teks
 *
 * @example <Loader />
 * @example <Loader fullScreen />
 * @example <Loader spinner />
 */
export function Loader({
  label = "Memuat…",
  spinner = false,
  fullScreen = false,
  muted = true,
}: LoaderProps) {
  const node = (
    <>
      {spinner && <Spinner />}
      <span className={muted ? "muted" : undefined} style={spinner ? { marginLeft: 6 } : undefined}>
        {label}
      </span>
    </>
  );

  if (fullScreen) {
    return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>{node}</div>;
  }

  return node;
}
