"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  GraduationCap,
  Sparkles,
} from "lucide-react";

import { usePortfolio } from "@/components/portfolio-provider";
import { EDITORIAL_CHAPTERS, SOCIAL_LINKS } from "@/lib/portfolio-content";
import { cn } from "@/lib/utils";

export default function AboutPage() {
  const router = useRouter();
  const { portfolio, sendMessage } = usePortfolio();
  const { profile, education, conflicts, sourceFiles } = portfolio;

  const [activeChapterId, setActiveChapterId] = React.useState(
    EDITORIAL_CHAPTERS[0].id
  );
  const [storyQuestion, setStoryQuestion] = React.useState("");

  const activeChapter =
    EDITORIAL_CHAPTERS.find((c) => c.id === activeChapterId) ??
    EDITORIAL_CHAPTERS[0];

  const location = profile.location ?? SOCIAL_LINKS.location;
  const email = profile.email ?? SOCIAL_LINKS.email;
  const phone = profile.phone ?? SOCIAL_LINKS.phone;
  const kbLabel =
    sourceFiles && sourceFiles.length > 0
      ? `${sourceFiles.length} PDFs consolidated`
      : "3 PDFs consolidated";

  const metadataRows = [
    { label: "name", value: profile.name, accent: "default" as const },
    {
      label: "role",
      value: portfolio.isPlaceholder
        ? "Senior Full Stack Developer"
        : profile.title,
      accent: "default" as const,
    },
    { label: "location", value: location, accent: "default" as const },
    { label: "email", value: email, accent: "primary" as const },
    { label: "phone", value: phone, accent: "default" as const },
    { label: "knowledge_base", value: kbLabel, accent: "tertiary" as const },
  ];

  const links = [
    { label: "linkedin", href: SOCIAL_LINKS.linkedin },
    { label: "github", href: SOCIAL_LINKS.github },
    { label: "portfolio", href: SOCIAL_LINKS.portfolio },
  ];

  function handleAskStory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = storyQuestion.trim() || activeChapter.askPrompt;
    setStoryQuestion("");
    router.push("/");
    void sendMessage(prompt);
  }

  return (
    <div className="w-full">
      {/* Editorial Hero Section with subtle architect grid */}
      <section className="bg-architect-grid border-b border-[var(--hairline-soft)]">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-10 sm:px-6 sm:pb-16 sm:pt-14 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary sm:hidden">
              {"// about"}
            </span>
            <p className="ml-auto font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-tertiary">
              AHMEDABAD, IN · 6+ YEARS PRODUCTION
            </p>
          </div>

          <h1 className="mt-3 font-display text-[clamp(2.1rem,5vw,3.3rem)] font-bold leading-[1.08] tracking-[-0.025em] text-ink">
            Rahul <span className="text-primary">Khanchandani</span>
          </h1>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Narrative Left Column */}
            <div className="space-y-5 lg:col-span-7">
              <p className="text-base leading-relaxed text-ink sm:text-[17px]">
                Senior full-stack engineer with 6+ years of experience building
                scalable, high-performance web applications and Node.js/TypeScript
                services across React, Next.js (SSR/SSG/ISR), MongoDB, Redis,
                MySQL, and AWS.
              </p>

              <p className="hidden text-sm leading-relaxed text-ink-variant sm:block">
                {portfolio.isPlaceholder
                  ? "Built a real-time analytics platform with under 200 ms latency, cut peak server CPU from 90% to 30% with an AWS SQS event-driven pipeline, boosted Core Web Vitals and Lighthouse scores (55 to 80+ at Lucent Innovation and 85+ on Next.js apps at AppVentory), slashed manual sales operations by 60%, and reduced production bugs by 40% through TDD. Strong in API design (REST, GraphQL, WebSockets), system design, observability, CI/CD, mentoring engineers, and daily AI-assisted development (Claude, OpenAI Codex)."
                  : profile.introduction}
              </p>

              <blockquote className="border-l-2 border-tertiary pl-4 font-mono text-xs leading-relaxed text-ink-variant">
                <span className="sm:hidden">
                  Cut peak EC2 CPU from 90% to 30% via AWS SQS, delivered &lt;200ms
                  analytics, and reduced bugs by 40% with TDD.
                </span>
                <span className="hidden sm:inline">
                  Every fact displayed across this portfolio and answered by the
                  AI assistant comes from one consolidated knowledge base built
                  from Rahul&apos;s verified resume PDFs.
                </span>
              </blockquote>

              <div className="flex flex-wrap gap-2.5 pt-1">
                {links.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hairline)] bg-[var(--surface-container)] px-3.5 py-2 font-mono text-xs font-medium text-ink transition-colors hover:border-[var(--primary-border)] hover:text-primary"
                  >
                    <span>{link.label}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>

            {/* Metadata Table & Highlight Metrics Right Column */}
            <div className="space-y-4 lg:col-span-5">
              {/* Mobile metrics first for crisp scannability */}
              <div className="grid grid-cols-3 gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-4 lg:order-2 lg:hidden">
                <div>
                  <p className="font-display text-lg font-bold text-tertiary tabular-nums">
                    90→30%
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">EC2 CPU</p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold text-primary tabular-nums">
                    &lt;200ms
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">Latency</p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold text-ink tabular-nums">
                    -40%
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">Prod Bugs</p>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)]">
                <dl className="divide-y divide-[var(--hairline-soft)]">
                  {metadataRows.map((row) => (
                    <div
                      key={row.label}
                      className="grid grid-cols-12 gap-2 px-4 py-3 font-mono text-xs"
                    >
                      <dt className="col-span-5 text-ink-muted">{row.label}</dt>
                      <dd
                        className={cn(
                          "col-span-7 break-words text-right font-medium",
                          row.accent === "primary"
                            ? "text-primary"
                            : row.accent === "tertiary"
                              ? "text-tertiary"
                              : "text-ink"
                        )}
                      >
                        {row.accent === "primary" ? (
                          <a
                            href={`mailto:${row.value}`}
                            className="hover:underline"
                          >
                            {row.value}
                          </a>
                        ) : (
                          row.value
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Desktop 3-stat metric card */}
              <div className="hidden grid-cols-3 gap-4 rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5 lg:grid">
                <div>
                  <p className="font-display text-2xl font-bold text-tertiary tabular-nums">
                    90→30%
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">Peak EC2 CPU</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-primary tabular-nums">
                    &lt;200ms
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">Query Latency</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-ink tabular-nums">
                    -40%
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">Prod Bugs</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Chapters */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
          {"// interactive chapters"}
        </p>

        {/* Mobile Chapter Pills */}
        <div
          role="tablist"
          aria-label="Engineering story chapters"
          className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1 lg:hidden"
        >
          {EDITORIAL_CHAPTERS.map((chapter) => {
            const active = chapter.id === activeChapterId;
            return (
              <button
                key={chapter.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveChapterId(chapter.id)}
                className={cn(
                  "relative shrink-0 rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-[var(--primary-border)] bg-[var(--primary-soft)] text-primary"
                    : "border-[var(--hairline)] bg-[var(--surface-container)] text-ink-variant"
                )}
              >
                {chapter.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Desktop Chapter List */}
          <div className="hidden space-y-3 lg:col-span-4 lg:block">
            {EDITORIAL_CHAPTERS.map((chapter) => {
              const active = chapter.id === activeChapterId;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => setActiveChapterId(chapter.id)}
                  aria-pressed={active}
                  className={cn(
                    "w-full rounded-xl border p-4 text-left transition-all duration-150 cursor-pointer",
                    active
                      ? "border-[var(--primary-border)] bg-[var(--primary-soft)]"
                      : "border-[var(--hairline)] bg-[var(--surface-container)] hover:border-[var(--primary-border)]/70"
                  )}
                >
                  <p
                    className={cn(
                      "font-mono text-[10px] font-medium uppercase tracking-[0.12em]",
                      active ? "text-primary" : "text-ink-muted"
                    )}
                  >
                    {chapter.eyebrow}
                  </p>
                  <p className="mt-1.5 font-display text-sm font-semibold text-ink">
                    {chapter.title}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Chapter Detail + Story AI Prompt */}
          <div className="space-y-4 lg:col-span-8">
            <article className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-tertiary">
                  {activeChapter.sectionEyebrow}
                </p>
                <span className="font-mono text-[11px] font-medium text-primary tabular-nums">
                  {activeChapter.metricBadge}
                </span>
              </div>

              <h2 className="mt-4 font-display text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-[28px]">
                {activeChapter.headline}
              </h2>

              <p className="mt-4 text-sm leading-relaxed text-ink-variant sm:text-[15px]">
                {activeChapter.body}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href={activeChapter.href}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface-low)] px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-[var(--primary-border)] hover:text-primary"
                >
                  View architecture details
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>

            {/* Ask Story AI Composer */}
            <form
              onSubmit={handleAskStory}
              className="flex items-center gap-2 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-container)] p-2 pl-4 focus-within:border-[var(--primary-border)]"
            >
              <Sparkles
                className="h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <input
                type="text"
                value={storyQuestion}
                onChange={(e) => setStoryQuestion(e.target.value)}
                placeholder="Ask the editorial AI about Rahul's architecture, leadership, or stack..."
                aria-label="Ask Story AI"
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-[var(--on-primary)] transition-opacity hover:opacity-90 cursor-pointer sm:px-5"
              >
                <span className="sm:hidden">Ask</span>
                <span className="hidden sm:inline">Ask Story AI</span>
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Education */}
      <section className="mx-auto max-w-6xl border-t border-[var(--hairline-soft)] px-4 py-12 sm:px-6 lg:px-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">
          {"// education"}
        </p>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {(education && education.length > 0
            ? education
            : [
                {
                  id: "msc",
                  degree: "M.Sc. in Information Technology",
                  institution: "DA-IICT, Gandhinagar, India",
                  duration: "Jul 2018 – May 2020",
                  field_of_study: null,
                  details: [],
                },
                {
                  id: "bca",
                  degree: "Bachelor of Computer Applications (BCA)",
                  institution: "Gujarat University, Ahmedabad, India",
                  duration: "Jul 2015 – May 2018",
                  field_of_study: null,
                  details: [],
                },
              ]
          ).map((edu) => (
            <article
              key={edu.id}
              className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
                    <GraduationCap
                      className="h-4 w-4 text-primary"
                      aria-hidden="true"
                    />
                    {edu.degree}
                    {edu.field_of_study ? ` · ${edu.field_of_study}` : ""}
                  </h3>
                  <p className="mt-1 text-xs text-ink-variant">
                    {edu.institution}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-ink-muted tabular-nums">
                  {edu.duration}
                </span>
              </div>
            </article>
          ))}
        </div>

        {/* Review Notes / Conflicts from PDF Consolidation */}
        {conflicts && conflicts.length > 0 && (
          <div className="mt-10 space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-tertiary">
              {"// review notes"}
            </p>
            {conflicts.map((conflict) => (
              <div
                key={conflict.id}
                className="rounded-xl border border-[var(--tertiary)]/35 bg-[var(--tertiary-soft)] p-4"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-tertiary">
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{conflict.field_or_entity}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-variant">
                  {conflict.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
