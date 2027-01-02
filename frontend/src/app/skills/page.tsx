"use client";

import * as React from "react";
import {
  Cloud,
  Code2,
  Database,
  Layers,
  LayoutGrid,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { usePortfolio } from "@/components/portfolio-provider";
import {
  VERIFIED_STACK_CATEGORIES,
  type StackCategoryItem,
} from "@/lib/portfolio-content";
import { cn } from "@/lib/utils";

const FILTER_TABS = [
  { id: "all", label: "All Categories", shortLabel: "All" },
  { id: "frontend", label: "Frontend", shortLabel: "Frontend" },
  { id: "backend", label: "Backend", shortLabel: "Backend" },
  { id: "ai", label: "AI & LLM", shortLabel: "AI & LLM" },
  { id: "database", label: "Database", shortLabel: "Database" },
  { id: "cloud", label: "Cloud & DevOps", shortLabel: "Cloud" },
  { id: "testing", label: "Testing Tools", shortLabel: "Tools" },
  { id: "languages", label: "Languages", shortLabel: "Languages" },
] as const;

function renderCategoryIcon(icon: StackCategoryItem["icon"]) {
  const cls = "h-4 w-4 text-primary";
  switch (icon) {
    case "frontend":
      return <LayoutGrid className={cls} aria-hidden="true" />;
    case "backend":
      return <Server className={cls} aria-hidden="true" />;
    case "ai":
      return <Sparkles className={cls} aria-hidden="true" />;
    case "database":
      return <Database className={cls} aria-hidden="true" />;
    case "cloud":
      return <Cloud className={cls} aria-hidden="true" />;
    case "testing":
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case "languages":
      return <Code2 className={cls} aria-hidden="true" />;
  }
}

export default function SkillsPage() {
  const { portfolio } = usePortfolio();
  const [selectedFilter, setSelectedFilter] = React.useState<string>("all");

  // Merge live backend skills into our structured Stitch categories when connected
  const categories: StackCategoryItem[] = React.useMemo(() => {
    if (portfolio.isPlaceholder || !portfolio.skills.length) {
      return VERIFIED_STACK_CATEGORIES;
    }

    const byId = new Map<string, string[]>();
    for (const group of portfolio.skills) {
      const lower = group.category.toLowerCase();
      let target = "";
      if (lower.includes("front")) target = "frontend";
      else if (lower.includes("back")) target = "backend";
      else if (lower.includes("ai") || lower.includes("llm")) target = "ai";
      else if (lower.includes("data")) target = "database";
      else if (lower.includes("cloud") || lower.includes("devops")) target = "cloud";
      else if (lower.includes("test") || lower.includes("tool")) target = "testing";
      else if (lower.includes("lang")) target = "languages";
      if (!target) continue;
      const existing = byId.get(target) ?? [];
      for (const s of group.skills) {
        if (!existing.includes(s)) existing.push(s);
      }
      byId.set(target, existing);
    }

    return VERIFIED_STACK_CATEGORIES.map((cat) => {
      const live = byId.get(cat.id);
      if (!live || live.length === 0) return cat;
      const merged = [...cat.skills];
      for (const s of live) {
        if (!merged.some((m) => m.toLowerCase() === s.toLowerCase())) {
          merged.push(s);
        }
      }
      return { ...cat, skills: merged };
    });
  }, [portfolio.isPlaceholder, portfolio.skills]);

  const totalCount = React.useMemo(() => {
    const unique = new Set<string>();
    for (const c of categories) {
      for (const s of c.skills) unique.add(s.toLowerCase());
    }
    return unique.size;
  }, [categories]);

  const visibleCategories = React.useMemo(() => {
    if (selectedFilter === "all") return categories;
    return categories.filter((c) => c.id === selectedFilter);
  }, [categories, selectedFilter]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--primary-border)] bg-[var(--primary-soft)] px-3 py-1 text-xs font-medium text-primary">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          Engineering Matrix · 6+ Years
        </span>
        <span className="font-mono text-xs text-ink-muted tabular-nums">
          {totalCount} Production Technologies
        </span>
      </div>

      <h1 className="mt-4 font-display text-[clamp(2rem,4.5vw,2.75rem)] font-bold leading-[1.12] tracking-[-0.025em] text-ink">
        Technical Stack &amp; Production Tooling
      </h1>

      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-variant sm:text-[15px]">
        Languages, frameworks, databases, cloud infrastructure, and testing
        tools used across production systems at AppVentory, Magenta Connect, and
        Lucent Innovation.
      </p>

      {/* Filter Pills */}
      <div
        role="tablist"
        aria-label="Filter stack by category"
        className="no-scrollbar mt-7 flex items-center gap-2 overflow-x-auto pb-1"
      >
        {FILTER_TABS.map((tab) => {
          const active = selectedFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedFilter(tab.id)}
              className={cn(
                "relative shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer",
                active
                  ? "border-ink bg-[var(--surface-high)] text-ink"
                  : "border-[var(--hairline)] bg-[var(--surface-container)] text-ink-variant hover:border-[var(--primary-border)] hover:text-ink"
              )}
            >
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Category Cards Grid */}
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
        {visibleCategories.map((cat) => (
          <section
            key={cat.id}
            className="flex flex-col rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5 transition-colors hover:border-[var(--primary-border)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface-low)]">
                  {renderCategoryIcon(cat.icon)}
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold text-ink">
                    {cat.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {cat.subtitle}
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {String(cat.skills.length).padStart(2, "0")}
              </span>
            </div>

            <div className="mt-5 flex flex-1 flex-wrap content-start gap-2">
              {cat.skills.map((skill) => {
                const isHighlighted = cat.highlighted.includes(skill);
                return (
                  <span
                    key={skill}
                    className={cn(
                      "inline-flex items-center rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors",
                      isHighlighted
                        ? "border-[var(--primary-border)] bg-[var(--primary-soft)] text-primary"
                        : "border-[var(--hairline)] bg-[var(--surface-low)] text-ink-variant"
                    )}
                  >
                    {skill}
                  </span>
                );
              })}
            </div>

            <p className="mt-5 border-t border-[var(--hairline-soft)] pt-3.5 text-[11px] text-ink-muted">
              {cat.footnote}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
