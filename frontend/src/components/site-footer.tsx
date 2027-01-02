import { SOCIAL_LINKS } from "@/lib/portfolio-content";

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--hairline-soft)] bg-[var(--surface-lowest)]/80">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 py-5 text-center sm:flex-row sm:px-8 sm:text-left">
        <p className="text-xs text-ink-muted">
          Rahul Khanchandani · Senior Full Stack Software Developer
        </p>
        <p className="font-mono text-[11px] text-ink-muted">
          {SOCIAL_LINKS.location} ·{" "}
          <a
            href={`mailto:${SOCIAL_LINKS.email}`}
            className="transition-colors hover:text-primary"
          >
            {SOCIAL_LINKS.email}
          </a>
        </p>
      </div>
    </footer>
  );
}
