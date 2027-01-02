"use client";

import { Briefcase } from "lucide-react";

import { usePortfolio } from "@/components/portfolio-provider";
import { Badge } from "@/components/ui/badge";

const FALLBACK_EXPERIENCE = [
  {
    id: "appventory",
    role: "Senior Software Engineer",
    company: "AppVentory",
    location: "Ahmedabad, India",
    duration: "Sep 2023 – Aug 2026",
    achievements: [
      "Re-architected synchronous Puppeteer PDF generation into an asynchronous AWS SQS pipeline, cutting peak EC2 CPU utilization from 90% to 30% (CloudWatch).",
      "Owned the end-to-end frontend of an affiliate link tracking platform with sub-200ms real-time analytics and fraud detection UI.",
      "Engineered automated lead and deal management workflows with React-Flow visual pipelines, eliminating 60% of manual operations.",
      "Built Next.js (SSR/SSG/ISR) apps achieving 85+ Lighthouse scores and Core Web Vitals (LCP <2.5s, CLS <0.1).",
      "Introduced Apollo Server GraphQL (-30% over-fetching), Pino structured logging, Socket.IO real-time notifications, and 90%+ Jest TDD coverage (-40% prod bugs).",
    ],
    technologies: [
      "TypeScript",
      "Node.js",
      "Next.js",
      "GraphQL",
      "AWS SQS",
      "MongoDB",
      "React-Flow",
      "Socket.IO",
      "Jest",
    ],
  },
  {
    id: "magenta",
    role: "Software Engineer",
    company: "Magenta Connect Pvt Ltd",
    location: "Ahmedabad, India",
    duration: "Jul 2021 – Sep 2023",
    achievements: [
      "Implemented Redis-backed JWT session authentication and RBAC Kanban ticketing supporting 500+ concurrent users.",
      "Modernized a legacy jQuery codebase to React 16+, Hooks, Redux Toolkit, and TypeScript (+40% frontend performance).",
      "Eliminated UI lag on data-heavy views with react-window virtualization and Intersection Observer lazy fetching.",
      "Integrated Sentry monitoring with custom alerts, reducing MTTD by 50%, and built a reusable atomic design system (-35% dev time).",
    ],
    technologies: [
      "React",
      "TypeScript",
      "Node.js",
      "Redis",
      "MySQL",
      "Redux Toolkit",
      "react-window",
      "Sentry",
    ],
  },
  {
    id: "lucent",
    role: "Junior Software Engineer / Frontend Engineer",
    company: "Lucent Innovation",
    location: "Ahmedabad, India (Remote)",
    duration: "Aug 2020 – Jun 2021",
    achievements: [
      "Developed RESTful CRUD APIs with Node.js and Express.js to create, track, and update e-commerce orders.",
      "Raised e-commerce Lighthouse scores from 55 to 80+ through code splitting, lazy loading, and asset optimization.",
      "Implemented responsive mobile-first UIs with debounced search, throttled infinite scroll, and skeleton states.",
    ],
    technologies: ["JavaScript", "Node.js", "Express.js", "React", "Material-UI", "SCSS"],
  },
];

export default function ExperiencePage() {
  const { portfolio, isLoadingResume } = usePortfolio();
  const list =
    portfolio.isPlaceholder || !portfolio.experience.length
      ? FALLBACK_EXPERIENCE
      : portfolio.experience;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--primary-border)] bg-[var(--primary-soft)] px-3 py-1 text-xs font-medium text-primary">
        <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
        Career Timeline · 6+ Years
      </div>

      <h1 className="mt-4 font-display text-[clamp(2rem,4.5vw,2.75rem)] font-bold leading-[1.12] tracking-[-0.025em] text-ink">
        Where I&apos;ve Built
      </h1>
      <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink-variant sm:text-[15px]">
        Production roles consolidated from verified resume PDFs without dropping
        unique responsibilities or measurable impact.
      </p>

      <div className="mt-10">
        {isLoadingResume ? (
          <div className="space-y-5" aria-label="Loading experience">
            {[0, 1, 2].map((key) => (
              <div
                key={key}
                className="h-44 animate-pulse rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)]"
              />
            ))}
          </div>
        ) : (
          <ol className="relative space-y-6 border-l border-[var(--hairline)] pl-6 sm:pl-8">
            {list.map((item, idx) => {
              const isFirst = idx === 0;
              return (
                <li key={item.id} className="relative">
                  <span
                    className={`absolute -left-[29px] top-6 h-2.5 w-2.5 rounded-full border-2 sm:-left-[37px] ${
                      isFirst
                        ? "border-primary bg-primary"
                        : "border-[var(--outline)] bg-surface"
                    }`}
                    aria-hidden="true"
                  />

                  <article className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5 transition-colors hover:border-[var(--primary-border)] sm:p-6">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h2 className="font-display text-lg font-semibold leading-snug text-ink">
                          {item.role}
                        </h2>
                        <p className="mt-1 font-mono text-xs text-primary">
                          {item.company}
                          {item.location ? (
                            <span className="text-ink-muted">
                              {" "}
                              · {item.location}
                            </span>
                          ) : null}
                        </p>
                      </div>

                      <span className="shrink-0 font-mono text-xs text-ink-muted tabular-nums">
                        {item.duration}
                      </span>
                    </div>

                    {item.achievements.length > 0 && (
                      <ul className="mt-4 space-y-2 text-xs leading-relaxed text-ink-variant sm:text-[13px]">
                        {item.achievements.map((achievement, aIdx) => (
                          <li key={aIdx} className="flex gap-2.5">
                            <span
                              className="mt-0.5 shrink-0 text-primary"
                              aria-hidden="true"
                            >
                              ▸
                            </span>
                            <span>{achievement}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {item.technologies && item.technologies.length > 0 && (
                      <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[var(--hairline-soft)] pt-4">
                        {item.technologies.map((tech) => (
                          <Badge key={tech} variant="outline">
                            {tech}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
