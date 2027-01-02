"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
} from "lucide-react";

import { usePortfolio } from "@/components/portfolio-provider";
import { Badge } from "@/components/ui/badge";

const PIPELINE_STAGES = [
  {
    step: "Stage 1 · Ingest",
    mobileStep: "01 · Express API Enqueue",
    title: "Express API Enqueue",
    description:
      "Validates report parameters, writes a request-level Pino audit log, and enqueues the job payload in milliseconds.",
  },
  {
    step: "Stage 2 · Buffer",
    mobileStep: "02 · Amazon SQS + Workers",
    title: "Amazon SQS Queue",
    description:
      "Absorbs traffic bursts with visibility timeouts and dead-letter retries without dropping jobs or starving API hosts.",
  },
  {
    step: "Stage 3 · Render",
    mobileStep: "03 · Puppeteer Worker Pool",
    title: "Puppeteer Worker",
    description:
      "Isolated worker nodes pull jobs at controlled concurrency to render PDFs safely off the main API EC2 host.",
  },
  {
    step: "Stage 4 · Dispatch",
    mobileStep: "04 · Email & CloudWatch",
    title: "Automated Delivery",
    description:
      "Dispatches completed reports via automated email with CloudWatch monitoring and AWS Secrets Manager config.",
  },
] as const;

const TECH_GROUPS = [
  "Node.js · Express.js",
  "AWS SQS · EC2 · CloudWatch",
  "Puppeteer · Pino · Jest TDD",
  "AWS CodeBuild · Secrets Manager",
] as const;

export default function ProjectsPage() {
  const { portfolio, isLoadingResume } = usePortfolio();
  const { projects } = portfolio;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {/* Case Study Hero */}
      <section id="case-study" className="scroll-mt-20">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--primary-border)] bg-[var(--primary-soft)] px-3 py-1 text-xs font-medium text-primary">
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            Backend &amp; AWS Cloud
          </span>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            AppVentory · Sep 2023 – Aug 2026
          </span>
        </div>

        <h1 className="mt-4 font-display text-[clamp(2rem,4.5vw,2.85rem)] font-bold leading-[1.12] tracking-[-0.025em] text-ink">
          Asynchronous PDF Pipeline with AWS SQS
        </h1>

        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-variant sm:text-base">
          Re-architecting synchronous Puppeteer PDF generation into an
          event-driven AWS SQS worker pipeline—cutting peak EC2 server CPU from
          90% to 30% while keeping API endpoints responsive under heavy report
          loads.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {TECH_GROUPS.map((group, idx) => (
            <Badge key={group} variant={idx === 0 ? "default" : "outline"} className="px-2.5 py-1">
              {group}
            </Badge>
          ))}
        </div>
      </section>

      {/* Performance Metrics */}
      <section className="mt-12 border-t border-[var(--hairline-soft)] pt-10">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
          {"// 01 · benchmarks"}
        </p>
        <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-ink">
          Performance Metrics
        </h2>
        <p className="mt-1 text-xs text-ink-muted sm:text-sm">
          Production impact measured via AWS CloudWatch and Jest CI telemetry.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-4 sm:p-5">
            <p className="text-xs text-ink-muted">Peak Server CPU</p>
            <p className="mt-2 font-display text-2xl font-bold text-primary tabular-nums sm:text-[26px]">
              90% → 30%
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">60-point drop on EC2</p>
          </div>
          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-4 sm:p-5">
            <p className="text-xs text-ink-muted">API Enqueue Latency</p>
            <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums sm:text-[26px]">
              &lt; 200ms
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">Non-blocking HTTP cycle</p>
          </div>
          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-4 sm:p-5">
            <p className="text-xs text-ink-muted">Jest TDD Coverage</p>
            <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums sm:text-[26px]">
              90%+
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">40% fewer prod bugs</p>
          </div>
          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-4 sm:p-5">
            <p className="text-xs text-ink-muted">Report Delivery</p>
            <p className="mt-2 font-display text-2xl font-bold text-primary tabular-nums sm:text-[26px]">
              100% Async
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">Automated email dispatch</p>
          </div>
        </div>

        {/* CloudWatch Before / After Bar Chart */}
        <div className="mt-5 rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-ink">
              AWS CloudWatch Peak CPU Utilization
            </h3>
            <span className="font-mono text-xs font-medium text-primary tabular-nums">
              -67% Peak Load
            </span>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-variant">
                  Before · Synchronous Puppeteer in Express API
                </span>
                <span className="font-mono font-medium text-[var(--coral)] tabular-nums">
                  90% CPU
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-high)]">
                <div
                  className="h-full rounded-full bg-[var(--coral)]"
                  style={{ width: "90%" }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-variant">
                  After · Event-Driven AWS SQS Worker Pipeline
                </span>
                <span className="font-mono font-medium text-primary tabular-nums">
                  30% CPU
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-high)]">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: "30%" }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* System Architecture Diagram */}
      <section className="mt-12 border-t border-[var(--hairline-soft)] pt-10">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
          System Architecture
        </h2>
        <p className="mt-1 text-xs text-ink-muted sm:text-sm">
          Decoupled request ingestion, durable SQS buffering, isolated Puppeteer
          workers, and CloudWatch observability.
        </p>

        <figure className="arch-diagram-frame mt-6 overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface-lowest)]">
          {/* Using <img> directly to preserve crisp native vector-like PNG rendering across dark/light */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/aws-sqs-architecture.png"
            alt="Architecture diagram showing Client Request to API Server (Node.js/Express), Amazon SQS Queue, Async Worker Pool (Puppeteer PDF Renderer), Amazon S3, and Automated Email Delivery, all monitored by AWS CloudWatch."
            className="h-auto w-full object-cover"
          />
          <figcaption className="flex flex-col justify-between gap-1 border-t border-[var(--hairline-soft)] bg-[var(--surface-container)] px-4 py-3 text-[11px] text-ink-muted sm:flex-row sm:items-center sm:px-5">
            <span>
              Figure 1 — Asynchronous PDF generation &amp; delivery pipeline on
              AWS EC2 + SQS.
            </span>
            <span className="font-mono">
              Pino JSON Audit Logs · Secrets Manager
            </span>
          </figcaption>
        </figure>

        {/* 4-Stage Pipeline Breakdown */}
        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STAGES.map((stage) => (
            <div
              key={stage.step}
              className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-4"
            >
              <p className="font-mono text-[11px] font-medium text-primary">
                {stage.step}
              </p>
              <h3 className="mt-1.5 font-display text-sm font-semibold text-ink">
                {stage.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink-variant">
                {stage.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Challenge & Solution */}
      <section className="mt-12 border-t border-[var(--hairline-soft)] pt-10">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
          Challenge &amp; Solution
        </h2>
        <p className="mt-1 text-xs text-ink-muted sm:text-sm">
          Why synchronous rendering failed under load and how migrating to AWS
          SQS resolved it.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <article className="flex flex-col rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--coral)]/35 bg-[var(--coral)]/10 text-[var(--coral)]">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="font-display text-lg font-semibold text-ink">
                The Challenge
              </h3>
            </div>
            <p className="mt-4 flex-1 text-sm leading-relaxed text-ink-variant">
              Analytical PDF reports were generated synchronously inside
              Express.js request handlers using headless Puppeteer. Concurrent
              report requests spawned multiple Chromium instances on the same
              EC2 hosts, driving peak CPU utilization to 90%, starving the
              Node.js event loop, and risking API latency spikes and timeouts.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Badge variant="tertiary">90% Peak CPU</Badge>
              <Badge variant="outline">Blocked Event Loop</Badge>
            </div>
          </article>

          <article className="flex flex-col rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--primary-border)] bg-[var(--primary-soft)] text-primary">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="font-display text-lg font-semibold text-ink">
                The AWS SQS Solution
              </h3>
            </div>
            <p className="mt-4 flex-1 text-sm leading-relaxed text-ink-variant">
              Migrated PDF generation to an asynchronous AWS SQS pipeline. The
              API immediately returns a queued confirmation while dedicated
              worker processes consume SQS messages at a steady concurrency
              rate, render PDFs, and email completed reports automatically.
              Added Pino JSON logging, AWS Secrets Manager, and Jest TDD (90%+
              coverage).
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Badge variant="default">30% Peak CPU</Badge>
              <Badge variant="outline">Automated Email Delivery</Badge>
            </div>
          </article>
        </div>
      </section>

      {/* Related Architectural Wins */}
      <section
        id="related-wins"
        className="mt-12 scroll-mt-20 border-t border-[var(--hairline-soft)] pt-10"
      >
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
          Related Architectural Wins
        </h2>
        <p className="mt-1 text-xs text-ink-muted sm:text-sm">
          Additional production optimizations delivered alongside the SQS
          migration.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <article className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-ink">
                  GraphQL Apollo API
                </h3>
                <p className="mt-0.5 font-mono text-[11px] text-primary">
                  Apollo Server · MongoDB Indexing
                </p>
              </div>
              <Badge variant="outline">-30% payload</Badge>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-variant sm:text-[13px]">
              Introduced GraphQL with Apollo Server so clients request only
              needed fields, reducing over-fetching by 30% alongside indexed
              MongoDB analytics queries.
            </p>
          </article>

          <article className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-ink">
                  Socket.IO &amp; React-Flow
                </h3>
                <p className="mt-0.5 font-mono text-[11px] text-primary">
                  Socket.IO · Next.js · React-Flow
                </p>
              </div>
              <Badge variant="outline">-60% manual ops</Badge>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-variant sm:text-[13px]">
              Built WebSocket notifications for live job status updates and
              visual React-Flow deal pipelines that cut manual sales operations
              by 60%.
            </p>
          </article>
        </div>
      </section>

      {/* All Consolidated Projects from Backend */}
      <section
        id="all-projects"
        className="mt-12 scroll-mt-20 border-t border-[var(--hairline-soft)] pt-10"
      >
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">
          {"// all projects"}
        </p>
        <h2 className="mt-1.5 font-display text-xl font-semibold tracking-tight text-ink">
          Consolidated Portfolio Projects
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {isLoadingResume ? (
            [0, 1].map((k) => (
              <div
                key={k}
                className="h-44 animate-pulse rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)]"
              />
            ))
          ) : (
            (portfolio.isPlaceholder
              ? [
                  {
                    id: "ext",
                    name: "User Productivity Chrome Extension (2024)",
                    role: "Creator / Developer",
                    description:
                      "Built a browser extension tracking per-domain time-on-site with granular analytics, leveraging Chrome's background service worker and storage APIs to persist session data and surface insights in a React popup UI.",
                    impact:
                      "Delivered granular per-domain activity analytics and enriched user productivity monitoring.",
                    technologies: ["TypeScript", "Chrome Extension API", "React"],
                    url: null,
                  },
                  {
                    id: "portfolio",
                    name: "Portfolio Website (2025)",
                    role: "Designer & Developer",
                    description:
                      "Designed and built a personal portfolio website from scratch featuring bold editorial design, animated sections, and responsive layout deployed on Vercel.",
                    impact:
                      "Showcases full-stack engineering background cleanly across desktop and mobile.",
                    technologies: ["Next.js", "TypeScript", "Tailwind CSS", "Vercel"],
                    url: "https://therahulyoudontknow.vercel.app",
                  },
                ]
              : projects
            ).map((project) => (
              <article
                key={project.id}
                className="flex flex-col rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-ink">
                      {project.name}
                    </h3>
                    {project.role && (
                      <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                        {project.role}
                      </p>
                    )}
                  </div>
                  {project.url && (
                    <a
                      href={project.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${project.name}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--hairline)] text-ink-variant transition-colors hover:border-[var(--primary-border)] hover:text-primary"
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                </div>

                <p className="mt-3 flex-1 text-xs leading-relaxed text-ink-variant sm:text-[13px]">
                  {project.description}
                </p>

                {project.impact && (
                  <p className="mt-3 rounded-lg border border-[var(--primary-border)] bg-[var(--primary-soft)] px-3 py-2 text-[11px] text-primary">
                    <span className="font-semibold">Impact: </span>
                    {project.impact}
                  </p>
                )}

                {project.technologies.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--hairline-soft)] pt-3.5">
                    {project.technologies.map((tech) => (
                      <Badge key={tech} variant="outline">
                        {tech}
                      </Badge>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
