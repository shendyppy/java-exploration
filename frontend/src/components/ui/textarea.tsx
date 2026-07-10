import * as React from "react";

import { cn } from "@/lib/utils";

/** Textarea (shadcn) — pasangan Input untuk field multibaris. */
export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[80px] w-full rounded-[var(--radius)] border-[1.5px] border-input bg-surface px-3.5 py-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow]",
          "placeholder:text-faint",
          "focus:border-primary focus:shadow-[var(--ring)]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
