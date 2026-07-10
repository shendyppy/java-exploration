"use client";
import { useState } from "react";
import { Icon } from "@/components/atoms";

/* ---------- Password input with show/hide + lead lock icon ---------- */
export function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="input-icon">
      <Icon name="lock" className="lead" />
      <input
        {...props}
        type={show ? "text" : "password"}
        className="input"
        style={{ paddingRight: 46 }}
      />
      <button
        type="button"
        className="trail"
        onClick={() => setShow((s) => !s)}
        tabIndex={-1}
        aria-label="toggle password"
      >
        <Icon name={show ? "visibility_off" : "visibility"} />
      </button>
    </div>
  );
}
