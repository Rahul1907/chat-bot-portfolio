import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tracking-[0.01em] transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-[var(--primary-border)] bg-[var(--primary-soft)] text-primary",
        secondary:
          "border-[var(--success)]/30 bg-[var(--success-soft)] text-[var(--success)]",
        tertiary:
          "border-[var(--tertiary)]/35 bg-[var(--tertiary-soft)] text-tertiary",
        outline:
          "border-[var(--hairline)] bg-[var(--surface-low)] text-ink-variant",
        subtle:
          "border-[var(--hairline-soft)] bg-[var(--surface-high)] text-ink-muted",
        dashed:
          "border-dashed border-[var(--outline-variant)] bg-[var(--surface-low)] text-ink-muted",
      },
    },
    defaultVariants: {
      variant: "outline",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
