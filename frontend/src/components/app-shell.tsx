"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Code2,
  FileDown,
  FileSearch,
  FolderGit2,
  Mail,
  Menu,
  MessageSquare,
  Plus,
  TerminalSquare,
  User,
  X,
} from "lucide-react";

import { usePortfolio } from "@/components/portfolio-provider";
import { SiteFooter } from "@/components/site-footer";
import { GitHubIcon, LinkedInIcon } from "@/components/social-icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { SOCIAL_LINKS } from "@/lib/portfolio-content";
import { cn } from "@/lib/utils";

const ROUTE_META: Record<string, { title: string; shortTitle: string }> = {
  "/about": { title: "AI Portfolio Home", shortTitle: "Editorial" },
  "/analyzer": { title: "Job Description Analyzer", shortTitle: "JD Analyzer" },
  "/projects": { title: "Case Study", shortTitle: "Case Study" },
  "/resume": { title: "Resume Builder", shortTitle: "Resume" },
  "/skills": { title: "Technical Stack", shortTitle: "Tech Stack" },
  "/experience": { title: "Experience", shortTitle: "Experience" },
  "/contact": { title: "Get in touch", shortTitle: "Contact" },
};

const WORKSPACE_LINKS = [
  { href: "/", label: "AI Chat", icon: MessageSquare },
  { href: "/about", label: "About & Story", icon: User },
  { href: "/skills", label: "Technical Stack", icon: Code2 },
  { href: "/projects", label: "Case Study", icon: FolderGit2 },
  { href: "/experience", label: "Experience", icon: Briefcase },
  { href: "/resume", label: "Resume Builder", icon: FileDown },
  { href: "/analyzer", label: "JD Analyzer", icon: FileSearch },
  { href: "/contact", label: "Contact", icon: Mail },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { apiOnline, messages, resetChat, portfolio } = usePortfolio();

  const [drawerState, setDrawerState] = React.useState<{
    open: boolean;
    path: string;
  }>({ open: false, path: pathname });
  const drawerOpen = drawerState.open && drawerState.path === pathname;
  const setDrawerOpen = React.useCallback(
    (open: boolean) => setDrawerState({ open, path: pathname }),
    [pathname]
  );

  const isHome = pathname === "/";
  const isChatActive = isHome && messages.length > 0;
  const routeKey =
    Object.keys(ROUTE_META).find((key) => pathname.startsWith(key)) ?? "";
  const pageMeta = ROUTE_META[routeKey];

  // Close drawer on Escape key
  React.useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, setDrawerOpen]);

  function handleBackToPortfolio() {
    if (isChatActive) {
      resetChat();
    } else {
      router.push("/");
    }
  }

  function handleNewChat() {
    resetChat();
    setDrawerOpen(false);
    if (!isHome) router.push("/");
  }

  const userPromptPreview = messages.find((m) => m.role === "user")?.content;

  return (
    <div className="flex min-h-dvh w-full flex-col bg-surface text-ink">
      {/* Slide-over Navigation Drawer (accessible from active chat menu or mobile) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
        >
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-[2px] cursor-pointer"
          />
          <aside className="relative z-10 flex h-full w-[280px] max-w-[85vw] flex-col border-r border-[var(--hairline)] bg-[var(--surface-lowest)] p-4">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--hairline-soft)]">
              <Link
                href="/"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-2.5"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--primary-border)] bg-[var(--primary-soft)] text-primary">
                  <TerminalSquare className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-display text-sm font-semibold text-ink">
                  Rahul AI
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--hairline)] text-ink-variant hover:bg-[var(--surface-high)] hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleNewChat}
              className="mt-4 flex h-10 w-full items-center gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] px-3.5 text-sm font-medium text-ink transition-colors hover:border-[var(--primary-border)] hover:bg-[var(--surface-high)] cursor-pointer"
            >
              <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>New conversation</span>
            </button>

            <nav aria-label="All pages" className="mt-5 flex-1 overflow-y-auto">
              <p className="mb-2 px-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                Portfolio &amp; Tools
              </p>
              <ul className="space-y-1">
                {WORKSPACE_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setDrawerOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                          active
                            ? "bg-[var(--primary-soft)] font-medium text-primary border border-[var(--primary-border)]"
                            : "text-ink-variant hover:bg-[var(--surface-high)] hover:text-ink border border-transparent"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {userPromptPreview && (
                <div className="mt-6 border-t border-[var(--hairline-soft)] pt-4">
                  <p className="mb-2 px-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                    Current Thread
                  </p>
                  <Link
                    href="/"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-2 rounded-lg bg-[var(--surface-low)] px-2.5 py-2 text-xs text-ink-variant hover:text-ink"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">{userPromptPreview}</span>
                  </Link>
                </div>
              )}
            </nav>

            <div className="mt-4 rounded-xl border border-[var(--hairline-soft)] bg-[var(--surface-low)] px-3 py-2.5">
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    apiOnline === true
                      ? "bg-[var(--success)]"
                      : apiOnline === false
                        ? "bg-tertiary"
                        : "bg-primary animate-pulse"
                  )}
                  aria-hidden="true"
                />
                <span className="font-medium text-ink">
                  {apiOnline === true
                    ? "Live KB connected"
                    : apiOnline === false
                      ? "Offline preview"
                      : "Connecting..."}
                </span>
              </div>
              <p className="mt-0.5 pl-4 font-mono text-[10px] text-ink-muted">
                {portfolio.sourceFiles && portfolio.sourceFiles.length > 0
                  ? `${portfolio.sourceFiles.length} PDFs consolidated`
                  : "3 PDFs consolidated"}
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Persistent Stitch-Matched Top Header */}
      <header className="sticky top-0 z-40 h-16 shrink-0 border-b border-[var(--hairline-soft)] bg-[var(--glass-bg)] backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Left region */}
          <div className="flex min-w-0 items-center gap-2.5">
            {isHome && !isChatActive ? (
              <Link
                href="/"
                className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-primary"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--hairline)] bg-[var(--surface-container)] text-ink">
                  <TerminalSquare className="h-4 w-4 text-primary" aria-hidden="true" />
                </span>
                <span className="font-display text-sm font-semibold tracking-tight text-ink">
                  Rahul AI
                </span>
                <span className="hidden text-xs text-ink-muted sm:inline">
                  Software &amp; AI
                </span>
              </Link>
            ) : isChatActive ? (
              <>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open navigation menu"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface-container)] text-ink transition-colors hover:bg-[var(--surface-high)] cursor-pointer"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleBackToPortfolio}
                  className="flex items-center gap-2 truncate text-sm font-semibold text-ink hover:text-primary cursor-pointer"
                >
                  <span>Rahul AI</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface-container)] px-2.5 text-xs font-medium text-ink transition-colors hover:bg-[var(--surface-high)] sm:px-3"
                  aria-label="Back to Portfolio"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Portfolio</span>
                </Link>
                <span className="hidden text-ink-muted sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="truncate font-display text-sm font-semibold text-ink">
                  <span className="hidden sm:inline">{pageMeta?.title ?? "Portfolio"}</span>
                  <span className="sm:hidden">{pageMeta?.shortTitle ?? "Portfolio"}</span>
                </span>
              </>
            )}
          </div>

          {/* Right region */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Inline desktop nav links on Landing page (mirrors Stitch header) */}
            {isHome && !isChatActive && (
              <nav
                aria-label="Primary sections"
                className="mr-1 hidden items-center gap-5 text-xs font-medium text-ink-variant lg:flex"
              >
                <a
                  href="#categories"
                  className="transition-colors hover:text-ink"
                >
                  Categories
                </a>
                <a
                  href="#selected-work"
                  className="transition-colors hover:text-ink"
                >
                  Selected Work
                </a>
                <Link
                  href="/about"
                  className="transition-colors hover:text-ink"
                >
                  About
                </Link>
                <Link
                  href="/skills"
                  className="transition-colors hover:text-ink"
                >
                  Stack
                </Link>
                <Link
                  href="/resume"
                  className="transition-colors hover:text-ink"
                >
                  Resume
                </Link>
                <Link
                  href="/analyzer"
                  className="transition-colors hover:text-ink"
                >
                  JD Fit
                </Link>
              </nav>
            )}

            {/* Theme Toggle (Night default / Light toggle) */}
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <div className="sm:hidden">
              <ThemeToggle compact />
            </div>

            {/* LinkedIn */}
            <a
              href={SOCIAL_LINKS.linkedin}
              target="_blank"
              rel="noreferrer"
              aria-label="LinkedIn"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface-container)] text-xs font-medium text-ink transition-colors hover:bg-[var(--surface-high)] md:w-auto md:px-3"
            >
              <LinkedInIcon className="h-3.5 w-3.5" />
              <span className="hidden md:inline">LinkedIn</span>
            </a>

            {/* GitHub */}
            <a
              href={SOCIAL_LINKS.github}
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface-container)] text-xs font-medium text-ink transition-colors hover:bg-[var(--surface-high)] md:w-auto md:px-3"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              <span className="hidden md:inline">GitHub</span>
            </a>

            {/* Get in touch */}
            <Link
              href="/contact"
              className="inline-flex h-8 shrink-0 items-center justify-center rounded-full bg-[var(--inverse-bg)] px-3 text-xs font-semibold text-[var(--inverse-fg)] transition-opacity hover:opacity-90 sm:px-3.5"
            >
              Get in touch
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={cn(
          "flex min-h-0 flex-1 flex-col",
          isChatActive && "h-[calc(100dvh-4rem)]"
        )}
      >
        {children}
      </main>

      {/* Persistent Footer (hidden only inside full-height active chat thread) */}
      {!isChatActive && <SiteFooter />}
    </div>
  );
}
