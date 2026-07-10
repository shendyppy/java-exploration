"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/atoms";

/* ORGANISMS — bagian UI kompleks/ber-state yang menyusun molecules & atoms
   menjadi satu unit fungsional besar (overlay, menu, dsb). */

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
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  width = 480,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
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
