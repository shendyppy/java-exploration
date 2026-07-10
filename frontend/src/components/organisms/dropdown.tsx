"use client";
import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";

/* ---------- Dropdown (Radix Popover) ----------
   Overlay untuk user-menu kanan atas & bell notifikasi. Pakai Radix Popover:
   - Portal + Popper → collision detection bawaan (flip/shift, collisionPadding)
     sehingga panel tak pernah terpotong tepi layar (bug lama: popover kanan
     keluar viewport karena `.popover-right{right:0}` relatif trigger).
   - focus-trap, ESC, dan click-outside ditangani Radix (naik aksesibilitas).

   Pola render-prop dipertahankan agar pemakaian di app-shell minim berubah:
     - `button({ open })` → Trigger (asChild). JANGAN beri onClick sendiri; Radix
       mengelola klik lewat Slot. `open` dipakai untuk rotasi chevron.
     - `children(close)` → isi Content; tiap item panggil `close()` setelah aksi.

   Catatan: animasi open HARUS opacity-only (lihat `.popover-content` di
   globals.css). Radix Popper men-set `transform` inline untuk memosisikan
   Content; keyframe yang menyentuh transform akan merusak posisi. */
export function Dropdown({
  button,
  children,
  align = "right",
  panelWidth,
  sideOffset = 10,
}: {
  button: (api: { open: boolean }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "left" | "right";
  panelWidth?: number;
  sideOffset?: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{button({ open })}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={align === "right" ? "end" : "start"}
          sideOffset={sideOffset}
          collisionPadding={12}
          className="popover-content"
          style={panelWidth ? { width: panelWidth } : undefined}
        >
          {children(() => setOpen(false))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
