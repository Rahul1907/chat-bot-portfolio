"use client";

import { ArrowUpRight } from "lucide-react";

import { usePortfolio } from "@/components/portfolio-provider";

interface ContactRow {
  glyph: string;
  label: string;
  value: string;
  href: string;
  external?: boolean;
}

export default function ContactPage() {
  const { portfolio } = usePortfolio();
  const { profile } = portfolio;

  const rows: ContactRow[] = [];

  if (profile.email) {
    rows.push({
      glyph: "@",
      label: "email",
      value: profile.email,
      href: `mailto:${profile.email}`,
    });
  }
  if (profile.phone) {
    rows.push({
      glyph: "#",
      label: "phone",
      value: profile.phone,
      href: `tel:${profile.phone.replace(/\s+/g, "")}`,
    });
  }
  if (profile.links) {
    for (const link of profile.links) {
      const url = link.url.trim();
      const href = url.startsWith("http")
        ? url
        : url.includes(".")
          ? `https://${url}`
          : "";
      if (!href) continue;
      const lower = link.label.toLowerCase();
      rows.push({
        glyph: lower.includes("linkedin")
          ? "in"
          : lower.includes("git")
            ? "gh"
            : "↗",
        label: lower,
        value: url,
        href,
        external: true,
      });
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#58a6ff]">
        {"// contact"}
      </p>
      <h1 className="mt-2 font-display text-[clamp(26px,4vw,40px)] font-bold leading-[1.15] tracking-[-0.02em] text-[#e6edf3]">
        Get in touch
      </h1>
      <p className="mt-2 font-mono text-xs leading-6 text-[#8b949e]">
        Direct contact details sourced from Rahul&apos;s consolidated resume
        knowledge base.
      </p>

      <div className="mt-10 space-y-3">
        {rows.length === 0 ? (
          <div className="rounded-[8px] border border-dashed border-[#21262d] bg-[#0d1117] p-6 font-mono text-xs text-[#8b949e]">
            Connect the FastAPI backend to load contact links from{" "}
            <code className="text-[#58a6ff]">GET /api/v1/resume</code>.
          </div>
        ) : (
          rows.map((row) => (
            <a
              key={`${row.label}-${row.value}`}
              href={row.href}
              target={row.external ? "_blank" : undefined}
              rel={row.external ? "noreferrer" : undefined}
              className="group flex items-center justify-between gap-4 rounded-[8px] border border-[#21262d] bg-[#0d1117] px-5 py-4 transition-colors hover:border-[#58a6ff]/50 hover:bg-[#161b22]"
            >
              <div className="flex min-w-0 items-center gap-4">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[#21262d] bg-[#161b22] font-mono text-xs text-[#58a6ff]"
                  aria-hidden="true"
                >
                  {row.glyph}
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#484f58]">
                    {row.label}
                  </p>
                  <p className="truncate font-mono text-sm text-[#e6edf3] group-hover:text-[#58a6ff]">
                    {row.value}
                  </p>
                </div>
              </div>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-[#484f58] transition-colors group-hover:text-[#58a6ff]"
                aria-hidden="true"
              />
            </a>
          ))
        )}
      </div>
    </div>
  );
}
