import { Icon } from "@/components/atoms";

/* ---------- Empty state ---------- */
export function EmptyState({
  icon,
  title,
  desc,
  action,
}: {
  icon?: string;
  title: string;
  desc?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      {icon && <Icon name={icon} size={34} color="var(--muted)" />}
      <h3>{title}</h3>
      {desc && <p className="muted">{desc}</p>}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
