"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Briefcase,
  Code2,
  FileDown,
  FileSearch,
  FolderGit2,
  Mail,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  User,
  X,
} from "lucide-react";

import { usePortfolio } from "@/components/portfolio-provider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "chat", icon: MessageSquare },
  { href: "/about", label: "about", icon: User },
  { href: "/experience", label: "experience", icon: Briefcase },
  { href: "/skills", label: "skills", icon: Code2 },
  { href: "/projects", label: "projects", icon: FolderGit2 },
  { href: "/resume", label: "resume builder", icon: FileDown },
  { href: "/analyzer", label: "jd analyzer", icon: FileSearch },
  { href: "/contact", label: "contact", icon: Mail },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { apiOnline, portfolio, messages, resetChat } = usePortfolio();

  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const isChatRoute = pathname === "/";

  function handleNewChat() {
    resetChat();
    setMobileOpen(false);
    if (!isChatRoute) {
      router.push("/");
    }
  }

  const userPromptPreview = messages.find((m) => m.role === "user")?.content;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-terminal-grid text-[#e6edf3]">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation sidebar"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-[1px] lg:hidden"
        />
      )}

      {/* ChatGPT-style Left Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#21262d] bg-[#0d1117] transition-all duration-200 lg:static lg:z-auto",
          sidebarCollapsed ? "lg:w-[68px]" : "lg:w-[260px]",
          mobileOpen
            ? "w-[268px] translate-x-0"
            : "w-[268px] -translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand + Collapse Controls */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#21262d] px-4">
          <Link
            href="/"
            className={cn(
              "font-display text-lg font-extrabold tracking-tight text-[#e6edf3]",
              sidebarCollapsed && "lg:mx-auto"
            )}
          >
            rk<span className="text-[#58a6ff]">.</span>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-7 w-7 items-center justify-center rounded-[4px] text-[#8b949e] transition-colors hover:bg-[#161b22] hover:text-[#e6edf3] cursor-pointer lg:inline-flex"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] text-[#8b949e] hover:bg-[#161b22] hover:text-[#e6edf3] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* New Chat Button */}
        <div className="shrink-0 p-3">
          <button
            type="button"
            onClick={handleNewChat}
            title="New chat"
            className={cn(
              "flex h-9 w-full items-center gap-2.5 rounded-[6px] border border-[#21262d] bg-[#161b22] px-3 font-mono text-xs text-[#e6edf3] transition-colors hover:border-[#58a6ff]/50 hover:text-[#58a6ff] cursor-pointer",
              sidebarCollapsed && "lg:justify-center lg:px-0"
            )}
          >
            <Plus className="h-3.5 w-3.5 shrink-0 text-[#58a6ff]" />
            <span className={cn(sidebarCollapsed && "lg:hidden")}>new chat</span>
          </button>
        </div>

        {/* Primary Navigation Links */}
        <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 pb-4">
          {!sidebarCollapsed && (
            <p className="mb-2 px-2.5 font-mono text-[10px] uppercase tracking-[0.15em] text-[#484f58]">
              {"// navigate"}
            </p>
          )}
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    title={item.label}
                    onClick={() => setMobileOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-[6px] px-2.5 py-2 font-mono text-xs tracking-[0.04em] transition-colors",
                      isActive
                        ? "border border-[#58a6ff]/25 bg-[#58a6ff]/[0.08] text-[#58a6ff]"
                        : "border border-transparent text-[#8b949e] hover:bg-[#161b22] hover:text-[#e6edf3]",
                      sidebarCollapsed && "lg:justify-center lg:px-0"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className={cn("truncate", sidebarCollapsed && "lg:hidden")}>
                      {item.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Active conversation preview (mirrors ChatGPT recent thread) */}
          {userPromptPreview && !sidebarCollapsed && (
            <div className="mt-6 border-t border-[#21262d] pt-4">
              <p className="mb-2 px-2.5 font-mono text-[10px] uppercase tracking-[0.15em] text-[#484f58]">
                {"// current thread"}
              </p>
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-[6px] px-2.5 py-2 font-mono text-[11px] text-[#8b949e] transition-colors hover:bg-[#161b22] hover:text-[#e6edf3]"
              >
                <span className="text-[#3fb950]">$</span>
                <span className="truncate">{userPromptPreview}</span>
              </Link>
            </div>
          )}
        </nav>

        {/* Bottom Status Footer */}
        <div className="shrink-0 border-t border-[#21262d] p-3">
          <div
            role="status"
            aria-live="polite"
            className={cn(
              "flex items-center gap-2 rounded-[6px] border border-[#21262d] bg-[#080c10] px-2.5 py-2 font-mono text-[11px]",
              sidebarCollapsed && "lg:justify-center lg:px-0"
            )}
          >
            <span
              className={cn(
                "h-2 w-2 shrink-0 rounded-full",
                apiOnline === true
                  ? "bg-[#3fb950]"
                  : apiOnline === false
                    ? "bg-[#484f58]"
                    : "bg-[#58a6ff] animate-pulse"
              )}
              aria-hidden="true"
            />
            <div className={cn("min-w-0 flex-1", sidebarCollapsed && "lg:hidden")}>
              <p className="truncate text-[#e6edf3]">
                {apiOnline === true
                  ? "live kb connected"
                  : apiOnline === false
                    ? "offline preview"
                    : "connecting..."}
              </p>
              <p className="truncate text-[10px] text-[#484f58]">
                {portfolio.sourceFiles && portfolio.sourceFiles.length > 0
                  ? `${portfolio.sourceFiles.length} consolidated pdfs`
                  : "single unified kb"}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Minimal Mobile Header (hidden on desktop for pure ChatGPT feel) */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#21262d] bg-[#080c10]/90 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation sidebar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-[#21262d] bg-[#0d1117] text-[#e6edf3]"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link
            href="/"
            className="font-display text-base font-extrabold tracking-tight text-[#e6edf3]"
          >
            rk<span className="text-[#58a6ff]">.</span>
          </Link>

          <button
            type="button"
            onClick={handleNewChat}
            aria-label="Start new chat"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-[#21262d] bg-[#0d1117] text-[#58a6ff]"
          >
            <Plus className="h-4 w-4" />
          </button>
        </header>

        {/* Scrollable route container (Chat manages its own inner scroll!) */}
        <main
          className={cn(
            "min-h-0 flex-1",
            isChatRoute ? "overflow-hidden" : "overflow-y-auto"
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
