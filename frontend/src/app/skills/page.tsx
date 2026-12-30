"use client";

import { usePortfolio } from "@/components/portfolio-provider";
import { Badge } from "@/components/ui/badge";

const CATEGORY_GLYPHS = ["{ }", "⚛", "⚙", "◈", "⚡", "✓", "🛠", "☁", "◎", "✦"];

export default function SkillsPage() {
  const { portfolio, isLoadingResume } = usePortfolio();
  const { skills, isPlaceholder } = portfolio;

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#58a6ff]">
        {"// skills"}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-[clamp(26px,4vw,40px)] font-bold leading-[1.15] tracking-[-0.02em] text-[#e6edf3]">
          Technical Stack
        </h1>
        {isPlaceholder && !isLoadingResume && (
          <Badge variant="dashed">placeholder data</Badge>
        )}
      </div>
      <p className="mt-2 max-w-2xl font-mono text-xs leading-6 text-[#8b949e]">
        Normalized technologies grouped across frontend, backend, databases,
        cloud &amp; DevOps, and testing.
      </p>

      <div className="mt-10">
        {isLoadingResume ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <div
                key={k}
                className="h-36 animate-pulse rounded-[8px] border border-[#21262d] bg-[#0d1117] p-5"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {skills.map((group, idx) => (
              <section
                key={group.category}
                className="rounded-[8px] border border-[#21262d] bg-[#0d1117] p-5 transition-colors hover:border-[#58a6ff]/40"
              >
                <div className="mb-4 flex items-center gap-2.5">
                  <span
                    className="font-mono text-xs text-[#58a6ff]"
                    aria-hidden="true"
                  >
                    {CATEGORY_GLYPHS[idx % CATEGORY_GLYPHS.length]}
                  </span>
                  <h2 className="font-display text-sm font-bold text-[#e6edf3]">
                    {group.category}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {group.skills.length === 0 ? (
                    <span className="font-mono text-xs italic text-[#484f58]">
                      not listed in consolidated kb
                    </span>
                  ) : group.isPlaceholder ? (
                    <span className="font-mono text-xs italic text-[#484f58]">
                      {group.skills[0]}
                    </span>
                  ) : (
                    group.skills.map((skill) => (
                      <Badge key={skill} variant="outline">
                        {skill}
                      </Badge>
                    ))
                  )}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
