import { Card } from "@/components/atoms";

/* ---------- Panel molecule ----------
   Section card berjudul: header (title + desc + extra) + body fleksibel.
   Dipakai tile "Arus Pengeluaran" & "Transaksi Terakhir" di Dashboard —
   SATU komponen yg sama → chrome-nya identik; `.panel{height:100%}` +
   grid `align-items:stretch` → kedua tile sejajar tinggi. Slot `desc`
   (sub-line di bawah title) dibuat eksplisit supaya KEDUA tile punya
   struktur header [title + desc] yang setara — title selalu sejajar. */
export function Panel({
  title,
  desc,
  extra,
  children,
  className,
  bodyClassName,
}: {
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
