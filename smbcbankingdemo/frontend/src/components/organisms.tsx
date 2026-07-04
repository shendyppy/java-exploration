"use client";
/* ============================================================
   ORGANISMS — bagian UI kompleks/ber-state yang menyusun molecules &
   atoms menjadi satu unit fungsional besar (overlay, menu, dsb).
   Mengimpor dari atoms (dan boleh molecules bila perlu).

   Layering: atoms ← molecules ← organisms.
   ============================================================ */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./atoms";

/* ---------- useClickOutside ----------
   Hook DRY untuk pola "tutup saat klik di luar". Pakai mousedown (bukan click)
   agar panel tertutup SEBELUM handler klik lain di body jalan — konsisten dgn Select.
   Callback disimpen di ref biar identitas-nya berubah tiap render tidak bikin
   effect re-subscribe listener. */
export function useClickOutside<T extends HTMLElement>(onOut: () => void) {
  const ref = useRef<T>(null);
  const cbRef = useRef(onOut);
  cbRef.current = onOut;

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) cbRef.current();
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return ref;
}

/* ---------- Modal ----------
   Overlay terpusat: dipakai detail mutasi, profil, kontak.
   - Dirender via createPortal ke document.body. KENAPA: halaman membungkus konten
     dgn class .fade-up (animation memakai transform) → ancestor tsb jadi containing
     block untuk position:fixed, sehingga overlay ikut konten yg di-scroll, bukan
     viewport. Portal memindahkan DOM ke <body> → bebas dari ancestor transform apapun.
   - ESC + klik overlay utk tutup; klik di dalam kartu dihentikan (stopPropagation).
   - Body scroll dikunci selama open & dikembalikan saat tutup.
   - onMouseDown (bukan onClick) di overlay supaya drag-select di dalam kartu tidak
     keliru menutup modal saat pointer dilepas di luar. */
export function Modal({ open, onClose, title, children, footer, width = 480 }: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="modal-overlay" onMouseDown={onClose}>
      <div
        className="modal-card fade-up"
        style={{ width }}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-head">
          <h3 style={{ fontSize: 17 }}>{title}</h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Dropdown ----------
   Wrapper posisi-relatif dengan panel popover absolut. Dipakai user-menu kanan atas
   & bell notifikasi. Pola render-prop:
     - `button({open, toggle})` → trigger (berisi state open utk aksesibilitas/chevron).
     - `children(close)`          → isi panel; tiap item panggil `close()` setelah aksi.
   Click-outside lewat useClickOutside pada wrapper; klik tombol (di dalam) jadi toggle. */
export function Dropdown({ button, children, align = "right", panelWidth }: {
  button: (api: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "left" | "right";
  panelWidth?: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside<HTMLDivElement>(() => setOpen(false));

  return (
    <div className="dropdown-anchor" ref={ref}>
      {button({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          className={`popover popover-${align}`}
          style={panelWidth ? { width: panelWidth } : undefined}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
