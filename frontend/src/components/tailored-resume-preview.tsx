"use client";

import { AlertCircle, Download, FileCheck2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getResumeDownloadUrl } from "@/lib/api";
import type { GenerateResumeResponse } from "@/types/portfolio";

interface TailoredResumePreviewProps {
  generated: GenerateResumeResponse;
  badgeLabel?: string;
}

export function TailoredResumePreview({
  generated,
  badgeLabel,
}: TailoredResumePreviewProps) {
  const { tailored_resume: resume, filename, download_url } = generated;
  const fullDownloadUrl = getResumeDownloadUrl(download_url);

  return (
    <div className="space-y-5 rounded-[8px] border border-[#3fb950]/35 bg-[#0d1117] p-5 sm:p-6">
      <div className="flex flex-col gap-4 border-b border-[#21262d] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-[#3fb950]" aria-hidden="true" />
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#3fb950]">
              {badgeLabel ?? "tailored pdf ready"}
            </span>
          </div>
          <h3 className="mt-1.5 font-display text-lg font-bold text-[#e6edf3]">
            {resume.headline}
          </h3>
          <p className="mt-0.5 truncate font-mono text-[11px] text-[#484f58]">
            {filename}
          </p>
        </div>

        <Button asChild size="lg" className="shrink-0">
          <a href={fullDownloadUrl} download={filename}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </a>
        </Button>
      </div>

      {/* Summary */}
      <p className="font-mono text-xs leading-6 text-[#e6edf3]/90">
        {resume.summary}
      </p>

      {/* Skills */}
      {resume.skills.length > 0 && (
        <div className="space-y-2 border-t border-[#21262d] pt-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#58a6ff]">
            {"// prioritized skills"}
          </p>
          <div className="space-y-1.5 font-mono text-xs">
            {resume.skills.map((group) => (
              <p key={group.category} className="text-[#8b949e]">
                <span className="text-[#e6edf3]">{group.category}: </span>
                {group.items.join(", ")}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Selected Experience Highlights */}
      {resume.experience.length > 0 && (
        <div className="space-y-4 border-t border-[#21262d] pt-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#58a6ff]">
            {"// selected experience"}
          </p>
          {resume.experience.map((exp, idx) => (
            <div key={`${exp.company}-${idx}`} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-display text-sm font-bold text-[#e6edf3]">
                  {exp.title}{" "}
                  <span className="font-mono text-xs font-normal text-[#58a6ff]">
                    · {exp.company}
                  </span>
                </p>
                <span className="font-mono text-[11px] text-[#484f58]">
                  {exp.duration}
                </span>
              </div>
              <ul className="space-y-1 font-mono text-xs leading-5 text-[#8b949e]">
                {exp.bullets.map((bullet, bIdx) => (
                  <li key={bIdx} className="flex gap-2">
                    <span className="text-[#3fb950]">▸</span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Selected Projects */}
      {resume.projects.length > 0 && (
        <div className="space-y-2.5 border-t border-[#21262d] pt-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#58a6ff]">
            {"// selected projects"}
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {resume.projects.map((proj) => (
              <div
                key={proj.name}
                className="rounded-[6px] border border-[#21262d] bg-[#080c10] p-3.5"
              >
                <p className="font-display text-xs font-bold text-[#e6edf3]">
                  {proj.name}
                </p>
                <p className="mt-1 font-mono text-[11px] leading-5 text-[#8b949e]">
                  {proj.description}
                </p>
                {proj.technologies.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {proj.technologies.slice(0, 5).map((t) => (
                      <Badge key={t} variant="subtle" className="text-[10px]">
                        {t}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Honesty notice for omitted JD requirements */}
      {resume.omitted_requirements.length > 0 && (
        <div className="rounded-[6px] border border-[#f78166]/30 bg-[#f78166]/[0.05] px-4 py-3">
          <p className="flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#f78166]">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Intentionally omitted (not documented in master_profile.md)
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {resume.omitted_requirements.map((req) => (
              <Badge key={req} variant="dashed" className="text-[10px]">
                {req}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
