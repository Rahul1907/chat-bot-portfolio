"use client";

import * as React from "react";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";

import { TailoredResumePreview } from "@/components/tailored-resume-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, generateTailoredResume } from "@/lib/api";
import type { GenerateResumeResponse } from "@/types/portfolio";

const ROLE_PRESETS = [
  "Senior Full Stack Software Engineer",
  "MERN Stack Developer",
  "Senior Frontend Engineer",
  "Senior Backend Engineer",
  "Senior Software Engineer",
];

export default function ResumeBuilderPage() {
  const roleId = React.useId();
  const jdId = React.useId();

  const [targetRole, setTargetRole] = React.useState(ROLE_PRESETS[0]);
  const [jobDescription, setJobDescription] = React.useState("");
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [generated, setGenerated] =
    React.useState<GenerateResumeResponse | null>(null);

  async function handleGenerate(roleOverride?: string) {
    const role = (roleOverride ?? targetRole).trim();
    if (role.length < 2 || isGenerating) return;

    setError(null);
    setTargetRole(role);
    setIsGenerating(true);

    try {
      const response = await generateTailoredResume({
        target_role: role,
        job_description: jobDescription.trim() || undefined,
      });
      setGenerated(response);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to generate tailored resume PDF right now."
      );
    } finally {
      setIsGenerating(false);
    }
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void handleGenerate();
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#58a6ff]">
        {"// resume builder"}
      </p>
      <h1 className="mt-2 font-display text-[clamp(26px,4vw,40px)] font-bold leading-[1.15] tracking-[-0.02em] text-[#e6edf3]">
        Role-Specific Resume PDF
      </h1>
      <p className="mt-2 max-w-2xl font-mono text-xs leading-6 text-[#8b949e]">
        Pick a role (or enter a custom title and optional job description). The
        backend selects and prioritizes only verified facts from{" "}
        <code className="text-[#58a6ff]">master_profile.md</code> and renders an
        ATS-friendly PDF with ReportLab.
      </p>

      {/* Preset Chips */}
      <div className="mt-7">
        <p className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.15em] text-[#484f58]">
          {"// quick presets"}
        </p>
        <div className="flex flex-wrap gap-2">
          {ROLE_PRESETS.map((preset) => {
            const active = targetRole.trim().toLowerCase() === preset.toLowerCase();
            return (
              <button
                key={preset}
                type="button"
                disabled={isGenerating}
                onClick={() => setTargetRole(preset)}
                className={`rounded-[4px] border px-3 py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                  active
                    ? "border-[#58a6ff]/50 bg-[#58a6ff]/12 text-[#58a6ff]"
                    : "border-[#21262d] bg-[#0d1117] text-[#8b949e] hover:border-[#58a6ff]/40 hover:text-[#e6edf3]"
                }`}
              >
                {preset}
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={onSubmit} className="mt-6 space-y-5">
        <div>
          <label
            htmlFor={roleId}
            className="mb-2 block font-mono text-[11px] text-[#8b949e]"
          >
            target_role
          </label>
          <Input
            id={roleId}
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="e.g. MERN Stack Developer, Staff Frontend Engineer..."
            disabled={isGenerating}
          />
        </div>

        <div>
          <label
            htmlFor={jdId}
            className="mb-2 block font-mono text-[11px] text-[#8b949e]"
          >
            job_description{" "}
            <span className="text-[#484f58]">(optional — helps prioritize bullets)</span>
          </label>
          <Textarea
            id={jdId}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Optionally paste a job description to tailor bullet selection and skill ordering..."
            rows={5}
            disabled={isGenerating}
          />
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={isGenerating || targetRole.trim().length < 2}
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Building Tailored PDF...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Generate Resume PDF
            </>
          )}
        </Button>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-[8px] border border-[#f85149]/35 bg-[#f85149]/10 px-4 py-3 font-mono text-xs text-[#ffa198]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {generated && (
        <div className="mt-10">
          <TailoredResumePreview generated={generated} />
        </div>
      )}
    </div>
  );
}
