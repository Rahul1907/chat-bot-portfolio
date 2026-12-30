"use client";

import * as React from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "#experience", label: "Experience" },
  { href: "#skills", label: "Skills" },
  { href: "#projects", label: "Projects" },
  { href: "#chat", label: "AI Chat" },
  { href: "#analyzer", label: "JD Analyzer" },
];

interface SiteHeaderProps {
  apiOnline: boolean | null;
}

export function SiteHeader({ apiOnline }: SiteHeaderProps) {
  const [menuOpen, setMenuOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <a
          href="#top"
          className="text-sm font-semibold tracking-tight text-foreground"
        >
          Rahul Khanchandani
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-neutral-600 transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <div
            className="hidden items-center gap-2 text-xs text-neutral-500 sm:flex"
            role="status"
            aria-live="polite"
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                apiOnline === true
                  ? "bg-neutral-900"
                  : apiOnline === false
                    ? "bg-neutral-300"
                    : "bg-neutral-400 animate-pulse"
              )}
              aria-hidden="true"
            />
            <span className="font-mono">
              {apiOnline === true
                ? "Live KB"
                : apiOnline === false
                  ? "Offline preview"
                  : "Connecting"}
            </span>
          </div>

          <button
            type="button"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border text-foreground md:hidden"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Mobile navigation"
          className="border-t border-border bg-background px-6 py-4 md:hidden"
        >
          <ul className="flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="block py-1 text-sm font-medium text-neutral-700 hover:text-foreground"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-border pt-3 font-mono text-xs text-neutral-500">
            Backend status:{" "}
            {apiOnline === true
              ? "Live KB connected"
              : apiOnline === false
                ? "Offline preview (placeholders shown)"
                : "Checking connection..."}
          </p>
        </nav>
      )}
    </header>
  );
}
