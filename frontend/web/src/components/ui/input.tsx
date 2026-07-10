import * as React from "react";

import { cn } from "@/lib/utils";

/** Input (shadcn) — meniru .input: tinggi 50px, border-input 1.5px, fokus
 *  menyala hijau via box-shadow var(--ring) (konsisten dgn token SMBC). */
export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-[50px] w-full rounded-[var(--radius)] border-[1.5px] border-input bg-surface px-3.5 text-[15px] text-ink outline-none transition-[border-color,box-shadow]",
          "placeholder:text-faint",
          "focus:border-primary focus:shadow-[var(--ring)]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "file:border-0 file:bg-transparent file:text-sm file:font-medium",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
