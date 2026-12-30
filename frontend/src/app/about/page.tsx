"use client";

import * as React from "react";
import { AlertCircle, ArrowUpRight, GraduationCap } from "lucide-react";

import { usePortfolio } from "@/components/portfolio-provider";
import { Badge } from "@/components/ui/badge";

export default function AboutPage() {
  const { portfolio, isLoadingResume } = usePortfolio();
  const { profile, education, conflicts, sourceFiles, isPlaceholder } = portfolio;

  const metadataRows = [
    { label: "name", value: profile.name },
    { label: "role", value: profile.title },
    ...(profile.location ? [{ label: "location", value: profile.location }] : []),
    ...(profile.email ? [{ label: "email", value: profile.email }] : []),
    ...(profile.phone ? [{ label: "phone", value: profile.phone }] : []),
    {
      label: "knowledge_base",
      value:
        sourceFiles && sourceFiles.length > 0
          ? `${sourceFiles.length} PDFs consolidated`
          : "single unified profile",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#58a6ff]">
        {"// about"}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-[clamp(26px,4vw,40px)] font-bold leading-[1.15] tracking-[-0.02em] text-[#e6edf3]">
          Rahul <span className="text-[#58a6ff]">Khanchandani</span>
        </h1>
        {isPlaceholder && !isLoadingResume && (
          <Badge variant="dashed">placeholder data</Badge>
        )}
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Narrative column */}
        <div className="space-y-5 lg:col-span-7">
          {isLoadingResume ? (
            <div className="animate-pulse space-y-3">
              <div className="h-4 w-full rounded bg-[#161b22]" />
              <div className="h-4 w-11/12 rounded bg-[#161b22]" />
              <div className="h-4 w-4/5 rounded bg-[#161b22]" />
            </div>
          ) : (
            <>
              <p className="font-mono text-sm leading-[1.8] text-[#e6edf3]/90">
                {profile.introduction}
              </p>
              <p className="font-mono text-xs leading-7 text-[#8b949e]">
                Every fact displayed across this portfolio and answered by the
                AI assistant comes from one consolidated knowledge base built
                from Rahul&apos;s verified resume PDFs.
              </p>
            </>
          )}

          {profile.links && profile.links.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {profile.links.map((link) => {
                const href = link.url.startsWith("http")
                  ? link.url
                  : link.url.includes(".")
                    ? `https://${link.url}`
                    : "";
                if (!href) return null;
                return (
                  <a
                    key={link.label}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#21262d] bg-[#0d1117] px-3 py-1.5 font-mono text-xs text-[#e6edf3] transition-colors hover:border-[#58a6ff]/50 hover:text-[#58a6ff]"
                  >
                    {link.label.toLowerCase()}
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                );
              })}
            </div>
          )}
        </div>

        {/* Key-value table column */}
        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-[8px] border border-[#21262d] bg-[#0d1117]">
            <dl className="divide-y divide-[#21262d]">
              {metadataRows.map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-12 gap-2 px-4 py-3 font-mono text-xs"
                >
                  <dt className="col-span-5 text-[#484f58]">{row.label}</dt>
                  <dd className="col-span-7 break-words text-right text-[#e6edf3]">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* Education */}
      {education && education.length > 0 && (
        <div className="mt-14 border-t border-[#21262d] pt-10">
          <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#58a6ff]">
            {"// education"}
          </p>
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {education.map((edu) => (
              <article
                key={edu.id}
                className="rounded-[8px] border border-[#21262d] bg-[#0d1117] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#e6edf3]">
                      <GraduationCap
                        className="h-4 w-4 text-[#58a6ff]"
                        aria-hidden="true"
                      />
                      {edu.degree}
                      {edu.field_of_study ? ` · ${edu.field_of_study}` : ""}
                    </h2>
                    <p className="mt-1 font-mono text-xs text-[#8b949e]">
                      {edu.institution}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-[#484f58]">
                    {edu.duration}
                  </span>
                </div>
                {edu.details && edu.details.length > 0 && (
                  <ul className="mt-3 space-y-1 font-mono text-xs text-[#8b949e]">
                    {edu.details.map((d, i) => (
                      <li key={i}>▸ {d}</li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Conflicts flagged transparently from consolidation */}
      {conflicts && conflicts.length > 0 && (
        <div className="mt-14 border-t border-[#21262d] pt-10">
          <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#f78166]">
            {"// review_notes"}
          </p>
          <p className="mt-2 font-mono text-xs text-[#8b949e]">
            Differences detected across source resume PDFs and preserved for
            transparency rather than silently overwritten:
          </p>
          <div className="mt-4 space-y-3">
            {conflicts.map((conflict) => (
              <div
                key={conflict.id}
                className="rounded-[8px] border border-[#f78166]/30 bg-[#f78166]/[0.05] p-4"
              >
                <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#f78166]">
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{conflict.field_or_entity}</span>
                </div>
                <p className="mt-1.5 font-mono text-xs leading-6 text-[#8b949e]">
                  {conflict.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
