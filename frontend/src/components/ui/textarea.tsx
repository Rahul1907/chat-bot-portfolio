import * as React from "react";

import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<"textarea">
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[88px] w-full rounded-[6px] border border-[#21262d] bg-[#0d1117] px-3.5 py-2.5 font-mono text-sm leading-relaxed text-[#e6edf3] placeholder:text-[#484f58] transition-colors focus-visible:border-[#58a6ff] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
