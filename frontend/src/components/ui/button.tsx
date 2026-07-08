import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Button (shadcn) — dipetakan ke token SMBC.
 * Varian meniru kelas semantik .btn/.btn-dark/.btn-outline/.btn-ghost/.btn-danger-ghost
 * agar seragam. Tinggi default 52px, sm 42px (sama dengan .btn/.btn-sm).
 *
 * Catatan: varian "lift" (shadow-btn) & lebar penuh dicapai via className
 * (`shadow-btn` / `w-full`) mengikuti idiome Tailwind, bukan size baru.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius)] font-bold transition-[background-color,box-shadow,transform] duration-150 active:translate-y-px focus-visible:outline-none focus-visible:shadow-[var(--ring)] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-[var(--primary-hover)]",
        dark: "bg-dark text-white hover:bg-[#0c1712]",
        outline:
          "bg-surface text-ink border-[1.5px] border-input hover:bg-surface-soft",
        ghost: "bg-transparent text-primary hover:bg-primary-soft",
        dangerGhost: "bg-transparent text-[#b23b2e] hover:bg-danger-soft",
      },
      size: {
        default: "h-[52px] px-[22px] text-[15px]",
        sm: "h-[42px] px-4 text-[13.5px]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
