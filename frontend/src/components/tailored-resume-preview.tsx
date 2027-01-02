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
    <div className="space-y-5 rounded-xl border border-[var(--success)]/35 bg-[var(--surface-container)] p-5 sm:p-6">
      <div className="flex flex-col gap-4 border-b border-[var(--hairline-soft)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <FileCheck2
              className="h-4 w-4 text-[var(--success)]"
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--success)]">
              {badgeLabel ?? "tailored pdf ready"}
            </span>
          </div>
          <h3 className="mt-1.5 font-display text-lg font-semibold text-ink">
            {resume.headline}
          </h3>
          <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted">
            {filename}
          </p>
        </div>

        <Button asChild size="default" className="shrink-0">
          <a href={fullDownloadUrl} download={filename}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </a>
        </Button>
      </div>

      {/* Summary */}
      <p className="text-xs leading-relaxed text-ink-variant sm:text-[13px]">
        {resume.summary}
      </p>

      {/* Skills */}
      {resume.skills.length > 0 && (
        <div className="space-y-2 border-t border-[var(--hairline-soft)] pt-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
            Prioritized Skills
          </p>
          <div className="space-y-1 text-xs">
            {resume.skills.map((group) => (
              <p key={group.category} className="text-ink-variant">
                <span className="font-semibold text-ink">{group.category}: </span>
                {group.items.join(", ")}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Selected Experience Highlights */}
      {resume.experience.length > 0 && (
        <div className="space-y-4 border-t border-[var(--hairline-soft)] pt-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
            Selected Experience
          </p>
          {resume.experience.map((exp, idx) => (
            <div key={`${exp.company}-${idx}`} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-display text-sm font-semibold text-ink">
                  {exp.title}{" "}
                  <span className="font-mono text-xs font-normal text-primary">
                    · {exp.company}
                  </span>
                </p>
                <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                  {exp.duration}
                </span>
              </div>
              <ul className="space-y-1 text-xs leading-relaxed text-ink-variant">
                {exp.bullets.map((bullet, bIdx) => (
                  <li key={bIdx} className="flex gap-2">
                    <span className="text-primary">▸</span>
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
        <div className="space-y-2.5 border-t border-[var(--hairline-soft)] pt-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
            Selected Projects
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {resume.projects.map((proj) => (
              <div
                key={proj.name}
                className="rounded-lg border border-[var(--hairline-soft)] bg-[var(--surface-low)] p-3.5"
              >
                <p className="font-display text-xs font-semibold text-ink">
                  {proj.name}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-variant">
                  {proj.description}
                </p>
                {proj.technologies.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {proj.technologies.slice(0, 5).map((t) => (
                      <Badge key={t} variant="outline" className="text-[10px]">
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
        <div className="rounded-lg border border-[var(--tertiary)]/35 bg-[var(--tertiary-soft)] px-4 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-tertiary">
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
