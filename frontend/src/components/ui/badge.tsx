import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-[3px] border px-2 py-0.5 font-mono text-[11px] tracking-[0.02em] transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-[#58a6ff]/30 bg-[#58a6ff]/12 text-[#58a6ff]",
        secondary:
          "border-[#3fb950]/30 bg-[#3fb950]/10 text-[#3fb950]",
        outline:
          "border-[#21262d] bg-[#161b22] text-[#e6edf3]",
        subtle:
          "border-[#58a6ff]/20 bg-[#58a6ff]/[0.06] text-[#8b949e]",
        dashed:
          "border-dashed border-[#484f58] bg-[#0d1117] text-[#8b949e]",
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
