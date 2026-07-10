"use client";
import { useEffect, useRef } from "react";

/* useClickOutside — hook DRY untuk pola "tutup saat klik di luar".
   Pakai mousedown (bukan click) agar panel tertutup SEBELUM handler klik lain di
   body jalan — konsisten dgn Select. Callback disimpen di ref biar identitas-nya
   berubah tiap render tidak bikin effect re-subscribe listener.

   Ditaruh di lib/hooks (bukan organisms) supaya bisa dipakai Select (molecule)
   DAN Dropdown (organism) tanpa melanggar aturan layering atoms ← molecules ←
   organisms (sebelumnya Select menduplikasi logic ini inline karena molekul
   dilarang import dari organism). */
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
