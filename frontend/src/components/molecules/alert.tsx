import { Icon } from "@/components/atoms";

/* ---------- Alert ---------- */
export function Alert({
  type = "error",
  children,
}: {
  type?: "error" | "info";
  children: React.ReactNode;
}) {
  return (
    <div className={`alert alert-${type}`}>
      <Icon name={type === "error" ? "error" : "info"} />
      <span>{children}</span>
    </div>
  );
}
