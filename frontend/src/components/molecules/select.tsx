"use client";
import { useState } from "react";
import { Icon } from "@/components/atoms";
import { useClickOutside } from "@/lib/hooks/use-click-outside";

/* ---------- Custom Select (pengganti native <select>) ----------
   Trigger TUNGGAL (satu baris, tinggi tetap 52px) → memastikan dua Select
   berdampingan (mis. filter Bulan + Rekening di Mutasi) selalu sejajar,
   walau opsi salah satunya punya sub (saldo). Sub tetap tampil di menu.

   Click-outside sekarang pakai useClickOutside bersama (dari lib/hooks), bukan
   duplikasi inline — memperbaiki pelanggaran aturan layering lama. */
export type SelectOption = { value: string; label: string; sub?: string; icon?: string };

export function Select({
  value,
  options,
  onChange,
  placeholder = "Pilih…",
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside<HTMLDivElement>(() => setOpen(false));
  const selected = options.find((o) => o.value === value);

  return (
    <div className={`select ${open ? "select-open" : ""}`} ref={ref}>
      <button type="button" className="select-trigger" onClick={() => setOpen((o) => !o)}>
        {selected?.icon && (
          <span className="select-trigger-ic">
            <Icon name={selected.icon} size={20} />
          </span>
        )}
        <span className={`select-trigger-label ${selected ? "" : "select-trigger-placeholder"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <Icon
          name="expand_more"
          color="var(--muted)"
          className="select-caret"
          style={{ transform: open ? "rotate(180deg)" : "none" }}
        />
      </button>
      {open && (
        <div className="select-menu">
          {options.map((o) => (
            <div
              key={o.value}
              className={`select-option ${o.value === value ? "select-option-active" : ""}`}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
            >
              {o.icon && (
                <span className="select-option-ic">
                  <Icon name={o.icon} size={22} />
                </span>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{o.label}</div>
                {o.sub && <div className="faint">{o.sub}</div>}
              </div>
              {o.value === value && <Icon name="check_circle" color="var(--primary)" size={22} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
