"use client";

import { ArrowUpRight } from "lucide-react";

import { usePortfolio } from "@/components/portfolio-provider";
import { Badge } from "@/components/ui/badge";

/* Rotating project highlight accents matched to therahulyoudontknow.vercel.app */
const IMPACT_STYLES = [
  "border-[#58a6ff]/30 bg-[#58a6ff]/12 text-[#58a6ff]",
  "border-[#3fb950]/30 bg-[#3fb950]/12 text-[#3fb950]",
  "border-[#f78166]/30 bg-[#f78166]/12 text-[#f78166]",
  "border-[#d2a8ff]/30 bg-[#d2a8ff]/12 text-[#d2a8ff]",
];

export default function ProjectsPage() {
  const { portfolio, isLoadingResume } = usePortfolio();
  const { projects, isPlaceholder } = portfolio;

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#58a6ff]">
        {"// projects"}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-[clamp(26px,4vw,40px)] font-bold leading-[1.15] tracking-[-0.02em] text-[#e6edf3]">
          Selected Work
        </h1>
        {isPlaceholder && !isLoadingResume && (
          <Badge variant="dashed">placeholder data</Badge>
        )}
      </div>
      <p className="mt-2 max-w-2xl font-mono text-xs leading-6 text-[#8b949e]">
        Projects extracted and merged across all three resumes with technology
        stacks and measurable outcomes.
      </p>

      <div className="mt-10">
        {isLoadingResume ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[0, 1, 2, 3].map((k) => (
              <div
                key={k}
                className="h-52 animate-pulse rounded-[8px] border border-[#21262d] bg-[#0d1117] p-6"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {projects.map((project, index) => (
              <article
                key={project.id}
                className="flex flex-col rounded-[8px] border border-[#21262d] bg-[#0d1117] p-6 transition-colors hover:border-[#58a6ff]/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] text-[#484f58]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h2 className="mt-1 font-display text-[17px] font-bold leading-[1.3] text-[#e6edf3]">
                      {project.name}
                    </h2>
                    {project.role && (
                      <p className="mt-0.5 font-mono text-[11px] text-[#484f58]">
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
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-[#21262d] text-[#8b949e] transition-colors hover:border-[#58a6ff]/50 hover:text-[#58a6ff]"
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                </div>

                <p className="mt-3 flex-1 font-mono text-xs leading-6 text-[#8b949e]">
                  {project.description}
                </p>

                <div
                  className={`mt-4 rounded-[4px] border px-3 py-2 font-mono text-[11px] leading-5 ${IMPACT_STYLES[index % IMPACT_STYLES.length]}`}
                >
                  <span className="font-medium">impact: </span>
                  {project.impact}
                </div>

                {project.technologies.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#21262d] pt-4">
                    {project.technologies.map((tech) => (
                      <Badge
                        key={tech}
                        variant={project.isPlaceholder ? "dashed" : "outline"}
                      >
                        {tech}
                      </Badge>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
