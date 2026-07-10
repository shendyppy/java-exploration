import { Icon } from "@/components/atoms";

/* ---------- Design stepper (circle + label + connector) ---------- */
export function DStepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="dstepper">
      {steps.map((label, i) => {
        const state = i < current ? "dstep-done" : i === current ? "dstep-active" : "";
        return (
          <div key={label} style={{ display: "flex", alignItems: "center" }}>
            <div className={`dstep ${state}`}>
              <div className="dstep-circle">
                {i < current ? <Icon name="check" size={19} /> : i + 1}
              </div>
              <div className="dstep-label">{label}</div>
            </div>
            {i < steps.length - 1 && (
              <div className={`dstep-conn ${i < current ? "dstep-conn-done" : ""}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
