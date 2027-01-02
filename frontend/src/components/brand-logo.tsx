import { cn } from "@/lib/utils";

interface BrandLogoProps {
  showSubtitle?: boolean;
  showNeuralTrace?: boolean;
  className?: string;
}

export function BrandLogo({
  showSubtitle = false,
  showNeuralTrace = false,
  className,
}: BrandLogoProps) {
  return (
    <div className={cn("flex items-center gap-3 min-w-0", className)}>
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Glowing Neon 'R' Badge */}
        <div
          className="neon-r-badge flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/60 bg-[var(--surface-lowest)] text-primary"
          aria-hidden="true"
        >
          <svg
            className="neon-r-glyph h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M6 19.5V4.5H13.2C16.2 4.5 18 6.1 18 8.8C18 10.9 16.7 12.4 14.6 12.9L18.4 19.5H15L11.6 13.3H8.9V19.5H6ZM8.9 10.8H12.9C14.3 10.8 15.1 10.1 15.1 8.8C15.1 7.6 14.3 6.9 12.9 6.9H8.9V10.8Z"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* Sleek Geometric Wordmark */}
        <div className="flex items-baseline gap-1">
          <span className="font-display text-[15px] font-semibold uppercase tracking-widest text-ink">
            Rahul
            <span className="neon-wordmark-accent font-mono text-primary">
              .AI
            </span>
          </span>
          {showSubtitle && (
            <span className="ml-1 hidden font-mono text-xs text-ink-muted sm:inline">
              Software &amp; AI
            </span>
          )}
        </div>
      </div>

      {/* Animated Neural Network Trace */}
      {showNeuralTrace && (
        <div className="hidden items-center pl-1 xl:flex" aria-hidden="true">
          <svg
            className="h-7 w-[110px] overflow-visible"
            viewBox="0 0 124 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Base Neural Mesh */}
            <g
              className="text-outline-variant"
              stroke="currentColor"
              strokeWidth="1"
              strokeLinecap="round"
            >
              <path d="M6 7 L38 14 L74 6 L116 14" opacity="0.55" />
              <path d="M6 21 L38 14 L74 22 L116 14" opacity="0.55" />
              <path d="M6 7 L38 22 L74 6" opacity="0.35" />
            </g>
            {/* Animated Active Signal Trace */}
            <path
              d="M6 7 L38 14 L74 6 L116 14"
              className="neural-trace-line text-primary"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Neural Nodes */}
            <circle
              cx="6"
              cy="7"
              r="2.2"
              className="neural-node-pulse fill-current text-primary"
            />
            <circle cx="6" cy="21" r="1.8" className="fill-current text-ink-muted" />
            <circle
              cx="38"
              cy="14"
              r="2.4"
              className="neural-node-pulse fill-current text-primary"
              style={{ animationDelay: "0.45s" }}
            />
            <circle cx="38" cy="22" r="1.8" className="fill-current text-ink-muted" />
            <circle
              cx="74"
              cy="6"
              r="2.4"
              className="neural-node-pulse fill-current text-primary"
              style={{ animationDelay: "0.9s" }}
            />
            <circle cx="74" cy="22" r="1.8" className="fill-current text-ink-muted" />
            <circle
              cx="116"
              cy="14"
              r="2.8"
              className="neural-node-pulse fill-current text-primary"
              style={{ animationDelay: "1.35s" }}
            />
          </svg>
        </div>
      )}
    </div>
  );
}
