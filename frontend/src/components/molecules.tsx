"use client";
/* ============================================================
   MOLECULES — komposisi kecil dari atoms (2–4 unit) yang membentuk
   satu fungsi UI koheren. Boleh ber-state ringan. Mengimpor HANYA dari
   atoms (tidak dari organisms).

   Layering: atoms ← molecules ← organisms.
   ============================================================ */
import { useEffect, useRef, useState } from "react";
import { Card, Icon } from "./atoms";

/* ---------- Field wrapper ---------- */
export function Field({ label, error, hint, children }: {
  label?: string;
  error?: string | null;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      {label && <label className="label">{label}</label>}
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

/* ---------- Password input with show/hide + lead lock icon ---------- */
export function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="input-icon">
      <Icon name="lock" className="lead" />
      <input {...props} type={show ? "text" : "password"} className="input" style={{ paddingRight: 46 }} />
      <button type="button" className="trail" onClick={() => setShow((s) => !s)} tabIndex={-1} aria-label="toggle password">
        <Icon name={show ? "visibility_off" : "visibility"} />
      </button>
    </div>
  );
}

/* ---------- Alert ---------- */
export function Alert({ type = "error", children }: { type?: "error" | "info"; children: React.ReactNode }) {
  return (
    <div className={`alert alert-${type}`}>
      <Icon name={type === "error" ? "error" : "info"} />
      <span>{children}</span>
    </div>
  );
}

/* ---------- Empty state ---------- */
export function EmptyState({ icon, title, desc, action }: { icon?: string; title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <div className="empty">
      {icon && <Icon name={icon} size={34} color="var(--muted)" />}
      <h3>{title}</h3>
      {desc && <p className="muted">{desc}</p>}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}

/* ---------- Custom Select (pengganti native <select>) ----------
   Trigger TUNGGAL (satu baris, tinggi tetap 52px) → memastikan dua Select
   berdampingan (mis. filter Bulan + Rekening di Mutasi) selalu sejajar,
   walau opsi salah satunya punya sub (saldo). Sub tetap tampil di menu. */
export type SelectOption = { value: string; label: string; sub?: string; icon?: string };

export function Select({ value, options, onChange, placeholder = "Pilih…" }: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);

  // Click-outside: mousedown supaya panel tertutup SEBELUM handler klik lain.
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div className={`select ${open ? "select-open" : ""}`} ref={ref}>
      <button type="button" className="select-trigger" onClick={() => setOpen((o) => !o)}>
        {selected?.icon && (
          <span className="select-trigger-ic"><Icon name={selected.icon} size={20} /></span>
        )}
        <span className={`select-trigger-label ${selected ? "" : "select-trigger-placeholder"}`}>{selected ? selected.label : placeholder}</span>
        <Icon name="expand_more" color="var(--muted)" className="select-caret" style={{ transform: open ? "rotate(180deg)" : "none" }} />
      </button>
      {open && (
        <div className="select-menu">
          {options.map((o) => (
            <div
              key={o.value}
              className={`select-option ${o.value === value ? "select-option-active" : ""}`}
              onClick={() => { onChange(o.value); setOpen(false); }}
            >
              {o.icon && (
                <span className="select-option-ic"><Icon name={o.icon} size={22} /></span>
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

/* ---------- LabeledSelect molecule ----------
   Field (label) + Select → satu "approach" seragam. Dipakai filter Mutasi
   (Bulan, Rekening) supaya keduanya sepadan: sama-sama berlabel & sama tinggi. */
export function LabeledSelect({ label, value, options, onChange, placeholder }: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      <Select value={value} options={options} onChange={onChange} placeholder={placeholder} />
    </Field>
  );
}

/* ---------- Panel molecule ----------
   Section card berjudul: header (title + desc + extra) + body fleksibel.
   Dipakai tile "Arus Pengeluaran" & "Transaksi Terakhir" di Dashboard —
   SATU komponen yg sama → chrome-nya identik; `.panel{height:100%}` +
   grid `align-items:stretch` → kedua tile sejajar tinggi. Slot `desc`
   (sub-line di bawah title) dibuat eksplisit supaya KEDUA tile punya
   struktur header [title + desc] yang setara — title selalu sejajar. */
export function Panel({ title, desc, extra, children, className, bodyClassName }: {
  title: React.ReactNode;
  desc?: React.ReactNode;
  extra?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <Card className={`panel ${className ?? ""}`}>
      <div className="panel-head">
        <div className="panel-titles">
          <h3>{title}</h3>
          {desc != null && desc !== "" && <div className="panel-desc">{desc}</div>}
        </div>
        {extra && <div className="panel-extra">{extra}</div>}
      </div>
      <div className={`panel-body ${bodyClassName ?? ""}`}>{children}</div>
    </Card>
  );
}

/* ---------- Design stepper (circle + label + connector) ---------- */
export function DStepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="dstepper">
      {steps.map((label, i) => {
        const state = i < current ? "dstep-done" : i === current ? "dstep-active" : "";
        return (
          <div key={label} style={{ display: "flex", alignItems: "center" }}>
            <div className={`dstep ${state}`}>
              <div className="dstep-circle">{i < current ? <Icon name="check" size={19} /> : i + 1}</div>
              <div className="dstep-label">{label}</div>
            </div>
            {i < steps.length - 1 && <div className={`dstep-conn ${i < current ? "dstep-conn-done" : ""}`} />}
          </div>
        );
      })}
    </div>
  );
}
