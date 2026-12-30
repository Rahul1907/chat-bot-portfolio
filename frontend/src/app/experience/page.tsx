"use client";

import { usePortfolio } from "@/components/portfolio-provider";
import { Badge } from "@/components/ui/badge";

export default function ExperiencePage() {
  const { portfolio, isLoadingResume } = usePortfolio();
  const { experience, isPlaceholder } = portfolio;

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#58a6ff]">
        {"// experience"}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-[clamp(26px,4vw,40px)] font-bold leading-[1.15] tracking-[-0.02em] text-[#e6edf3]">
          Where I&apos;ve built
        </h1>
        {isPlaceholder && !isLoadingResume && (
          <Badge variant="dashed">placeholder data</Badge>
        )}
      </div>
      <p className="mt-2 max-w-2xl font-mono text-xs leading-6 text-[#8b949e]">
        Timeline consolidated from all verified resume PDFs without dropping
        unique responsibilities or metrics.
      </p>

      <div className="mt-10">
        {isLoadingResume ? (
          <div className="space-y-6" aria-label="Loading experience">
            {[0, 1, 2].map((key) => (
              <div
                key={key}
                className="animate-pulse rounded-[8px] border border-[#21262d] bg-[#0d1117] p-6"
              >
                <div className="h-4 w-48 rounded bg-[#161b22]" />
                <div className="mt-3 h-3 w-32 rounded bg-[#161b22]" />
                <div className="mt-5 h-3 w-full rounded bg-[#161b22]" />
                <div className="mt-2 h-3 w-4/5 rounded bg-[#161b22]" />
              </div>
            ))}
          </div>
        ) : (
          <ol className="relative space-y-6 border-l border-[#21262d] pl-6 sm:pl-8">
            {experience.map((item, idx) => {
              const isCurrent =
                idx === 0 && /present|current/i.test(item.duration);
              return (
                <li key={item.id} className="relative">
                  <span
                    className={`absolute -left-[29px] top-6 h-2.5 w-2.5 rounded-full border-2 sm:-left-[37px] ${
                      isCurrent
                        ? "border-[#3fb950] bg-[#3fb950]"
                        : "border-[#58a6ff] bg-[#080c10]"
                    }`}
                    aria-hidden="true"
                  />

                  <article className="rounded-[8px] border border-[#21262d] bg-[#0d1117] p-5 transition-colors hover:border-[#58a6ff]/40 sm:p-6">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="font-display text-[17px] font-bold leading-snug text-[#e6edf3]">
                            {item.role}
                          </h2>
                          {isCurrent && (
                            <Badge variant="secondary">current</Badge>
                          )}
                        </div>
                        <p className="mt-1 font-mono text-xs text-[#58a6ff]">
                          {item.company}
                          {item.location ? (
                            <span className="text-[#484f58]">
                              {" "}
                              · {item.location}
                            </span>
                          ) : null}
                        </p>
                      </div>

                      <span className="shrink-0 font-mono text-[11px] text-[#8b949e] tabular-nums">
                        {item.duration}
                      </span>
                    </div>

                    {item.achievements.length > 0 && (
                      <ul className="mt-4 space-y-2.5 font-mono text-xs leading-6 text-[#8b949e]">
                        {item.achievements.map((achievement, aIdx) => (
                          <li key={aIdx} className="flex gap-2.5">
                            <span
                              className="mt-0.5 shrink-0 text-[#3fb950]"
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
                      <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[#21262d] pt-4">
                        {item.technologies.map((tech) => (
                          <Badge key={tech} variant="subtle">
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
