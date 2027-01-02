"use client";

import * as React from "react";
import {
  AlertCircle,
  Briefcase,
  Check,
  Code2,
  Copy,
  Download,
  FileText,
  Layers,
  Loader2,
  Server,
  SlidersHorizontal,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ApiError,
  generateTailoredResume,
  getResumeDownloadUrl,
} from "@/lib/api";
import {
  RESUME_BUILDER_PROJECTS,
  RESUME_SKILL_GROUPS,
  SAMPLE_JD_TEXT,
  SOCIAL_LINKS,
} from "@/lib/portfolio-content";
import { cn } from "@/lib/utils";
import type { GenerateResumeResponse } from "@/types/portfolio";

const ROLE_PRESETS = [
  {
    id: "fullstack",
    label: "FULL STACK",
    title: "Senior Full Stack Software Developer",
    icon: "fullstack" as const,
  },
  {
    id: "mern",
    label: "MERN STACK",
    title: "Senior Software Engineer (MERN Stack)",
    icon: "mern" as const,
  },
  {
    id: "frontend",
    label: "FRONTEND",
    title: "Senior Frontend Engineer",
    icon: "frontend" as const,
  },
  {
    id: "backend",
    label: "BACKEND",
    title: "Senior Backend Engineer (Node.js)",
    icon: "backend" as const,
  },
];

function renderPresetIcon(icon: (typeof ROLE_PRESETS)[number]["icon"]) {
  const cls = "h-3.5 w-3.5";
  if (icon === "fullstack") return <Layers className={cls} aria-hidden="true" />;
  if (icon === "mern") return <Code2 className={cls} aria-hidden="true" />;
  if (icon === "frontend") return <FileText className={cls} aria-hidden="true" />;
  return <Server className={cls} aria-hidden="true" />;
}

export default function ResumeBuilderPage() {
  const roleId = React.useId();
  const jdId = React.useId();

  const [presetId, setPresetId] = React.useState(ROLE_PRESETS[0].id);
  const [targetRole, setTargetRole] = React.useState(ROLE_PRESETS[0].title);
  const [jobDescription, setJobDescription] = React.useState("");

  const [selectedProjects, setSelectedProjects] = React.useState<string[]>(
    RESUME_BUILDER_PROJECTS.map((p) => p.id)
  );
  const [selectedSkills, setSelectedSkills] = React.useState<string[]>(
    RESUME_SKILL_GROUPS.flatMap((g) => [...g.skills])
  );
  const [pageLayout, setPageLayout] = React.useState<"1-Page Executive" | "2-Page Detailed">(
    "1-Page Executive"
  );
  const [exportFormat, setExportFormat] = React.useState<"PDF (A4)" | "PDF (US Letter)">(
    "PDF (A4)"
  );
  const [highlightMetrics, setHighlightMetrics] = React.useState(true);
  const [includeEducation, setIncludeEducation] = React.useState(true);

  const [isGenerating, setIsGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [generated, setGenerated] =
    React.useState<GenerateResumeResponse | null>(null);

  function toggleProject(id: string) {
    setSelectedProjects((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSkill(skill: string) {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((item) => item !== skill) : [...prev, skill]
    );
  }

  function selectPreset(preset: (typeof ROLE_PRESETS)[number]) {
    setPresetId(preset.id);
    setTargetRole(preset.title);
    setGenerated(null);
  }

  const activeProjects = RESUME_BUILDER_PROJECTS.filter((p) =>
    selectedProjects.includes(p.id)
  );

  const summaryText = highlightMetrics
    ? "Senior full-stack engineer with 6+ years of experience building scalable web applications with React, Next.js, TypeScript, and Node.js. Delivered sub-200ms analytics platforms, cut peak EC2 CPU utilization from 90% to 30% via AWS SQS, and reduced production bugs by 40% through Jest TDD."
    : "Senior full-stack engineer with 6+ years of experience building scalable web applications with React, Next.js, TypeScript, and Node.js across distributed backend services, cloud infrastructure, and modern frontend architectures.";

  function buildMarkdown(): string {
    const lines = [
      `# Rahul Khanchandani`,
      `**${targetRole}**`,
      `${SOCIAL_LINKS.location} · ${SOCIAL_LINKS.email} · ${SOCIAL_LINKS.linkedin} · ${SOCIAL_LINKS.github}`,
      ``,
      `## Summary`,
      summaryText,
      ``,
      `## Core Technical Skills`,
      ...RESUME_SKILL_GROUPS.map((g) => {
        const list = g.skills.filter((s) => selectedSkills.includes(s));
        return list.length ? `- **${g.label}:** ${list.join(", ")}` : "";
      }).filter(Boolean),
      ``,
      `## Selected Experience & Projects`,
      ...activeProjects.flatMap((p) => [
        `### ${p.company} (${p.duration})`,
        p.summary,
        ``,
      ]),
    ];
    if (includeEducation) {
      lines.push(
        `## Education`,
        `- **M.Sc. in Information Technology** — DA-IICT, Gandhinagar (2018–2020)`,
        `- **B.C.A.** — Gujarat University, Ahmedabad (2015–2018)`
      );
    }
    return lines.join("\n");
  }

  async function handleCopyMarkdown() {
    try {
      await navigator.clipboard.writeText(buildMarkdown());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  }

  async function handleGeneratePdf() {
    const role = targetRole.trim();
    if (role.length < 2 || isGenerating) return;
    setError(null);
    setIsGenerating(true);
    try {
      const response = await generateTailoredResume({
        target_role: role,
        job_description: jobDescription.trim() || undefined,
      });
      setGenerated(response);
      // Trigger direct browser download when backend returns a PDF URL
      const url = getResumeDownloadUrl(response.download_url);
      const a = document.createElement("a");
      a.href = url;
      a.download = response.filename;
      a.target = "_blank";
      a.rel = "noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to generate tailored resume PDF right now. Ensure the backend is running."
      );
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="w-full">
      {/* Subtle Architect Grid Header */}
      <section className="bg-architect-grid border-b border-[var(--hairline-soft)]">
        <div className="mx-auto max-w-6xl px-4 pb-6 pt-10 sm:px-6 sm:pb-8 sm:pt-12 lg:px-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
            <span className="sm:hidden">{"// resume builder"}</span>
            <span className="hidden sm:inline">
              Verified Production Knowledge Base
            </span>
          </p>
          <h1 className="mt-2 font-display text-[clamp(2rem,4.5vw,2.75rem)] font-bold leading-[1.12] tracking-[-0.025em] text-ink">
            Resume Builder
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink-variant sm:text-[15px]">
            Select verified projects, toggle core Frontend, Backend, and DevOps
            skills, and configure formatting options to assemble a tailored
            resume for Rahul Khanchandani.
          </p>

          {/* Role Preset Tabs */}
          <div className="no-scrollbar mt-6 flex items-center gap-2 overflow-x-auto pb-1">
            {ROLE_PRESETS.map((preset) => {
              const active = presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectPreset(preset)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-medium tracking-[0.04em] transition-colors cursor-pointer",
                    active
                      ? "border-[var(--primary-border)] bg-[var(--primary-soft)] text-primary"
                      : "border-[var(--hairline)] bg-[var(--surface-container)] text-ink-muted hover:text-ink"
                  )}
                >
                  {renderPresetIcon(preset.icon)}
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Builder 2-Column Workspace */}
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Controls Column */}
          <div className="space-y-4 lg:col-span-5">
            {/* 1. Target Job Description */}
            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
                  <Briefcase className="h-4 w-4 text-primary" aria-hidden="true" />
                  Target Job Description
                </h2>
                <button
                  type="button"
                  onClick={() => setJobDescription(SAMPLE_JD_TEXT)}
                  className="rounded-full border border-[var(--hairline)] bg-[var(--surface-low)] px-2.5 py-1 text-[11px] font-medium text-ink-variant hover:border-[var(--primary-border)] hover:text-primary cursor-pointer"
                >
                  Load sample JD
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor={roleId}
                    className="mb-1.5 block font-mono text-[11px] text-ink-muted"
                  >
                    target_role
                  </label>
                  <Input
                    id={roleId}
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    disabled={isGenerating}
                  />
                </div>
                <div>
                  <label
                    htmlFor={jdId}
                    className="mb-1.5 block font-mono text-[11px] text-ink-muted"
                  >
                    job_requirements (optional)
                  </label>
                  <Textarea
                    id={jdId}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste job requirements, key stack, or responsibilities to dynamically tailor the generated resume PDF..."
                    rows={4}
                    disabled={isGenerating}
                    className="text-xs"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-ink-muted">
                  <span>Role preset active · Paste JD to tailor</span>
                  {jobDescription && (
                    <button
                      type="button"
                      onClick={() => setJobDescription("")}
                      className="text-ink-variant hover:text-ink underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Key Projects */}
            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
                  <Code2 className="h-4 w-4 text-primary" aria-hidden="true" />
                  Key Projects
                </h2>
                <span className="font-mono text-[11px] text-primary tabular-nums">
                  {selectedProjects.length} selected
                </span>
              </div>

              <div className="mt-3.5 space-y-2.5">
                {RESUME_BUILDER_PROJECTS.map((project) => {
                  const checked = selectedProjects.includes(project.id);
                  return (
                    <button
                      key={project.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleProject(project.id)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer",
                        checked
                          ? "border-[var(--primary-border)] bg-[var(--primary-soft)]"
                          : "border-[var(--hairline-soft)] bg-[var(--surface-low)] hover:border-[var(--hairline)]"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                          checked
                            ? "border-primary bg-primary text-[var(--on-primary)]"
                            : "border-[var(--outline-variant)] bg-transparent"
                        )}
                      >
                        {checked && <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-ink">
                          {project.title}
                        </span>
                        <span className="mt-0.5 block font-mono text-[11px] text-ink-muted">
                          {project.meta}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Core Technical Skills */}
            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
                  <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
                  Core Technical Skills
                </h2>
                <span className="font-mono text-[11px] text-primary tabular-nums">
                  {selectedSkills.length} active
                </span>
              </div>

              <div className="mt-4 space-y-3.5">
                {RESUME_SKILL_GROUPS.map((group) => (
                  <div key={group.id}>
                    <p className="mb-1.5 text-[11px] text-ink-muted">
                      {group.label}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.skills.map((skill) => {
                        const active = selectedSkills.includes(skill);
                        return (
                          <button
                            key={skill}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleSkill(skill)}
                            className={cn(
                              "rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer",
                              active
                                ? "border-[var(--primary-border)] bg-[var(--primary-soft)] text-primary"
                                : "border-[var(--hairline)] bg-[var(--surface-low)] text-ink-muted line-through opacity-70"
                            )}
                          >
                            {skill}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. Formatting & Export */}
            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5">
              <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
                <SlidersHorizontal
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                Formatting &amp; Export
              </h2>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] text-ink-muted">
                    Page Layout
                  </label>
                  <select
                    value={pageLayout}
                    onChange={(e) =>
                      setPageLayout(e.target.value as typeof pageLayout)
                    }
                    className="h-9 w-full rounded-lg border border-[var(--hairline)] bg-[var(--surface-low)] px-2.5 text-xs text-ink focus:border-primary focus:outline-none"
                  >
                    <option value="1-Page Executive">1-Page Executive</option>
                    <option value="2-Page Detailed">2-Page Detailed</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-ink-muted">
                    Export Format
                  </label>
                  <select
                    value={exportFormat}
                    onChange={(e) =>
                      setExportFormat(e.target.value as typeof exportFormat)
                    }
                    className="h-9 w-full rounded-lg border border-[var(--hairline)] bg-[var(--surface-low)] px-2.5 text-xs text-ink focus:border-primary focus:outline-none"
                  >
                    <option value="PDF (A4)">PDF (A4)</option>
                    <option value="PDF (US Letter)">PDF (US Letter)</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 text-xs text-ink-variant">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={highlightMetrics}
                    onChange={(e) => setHighlightMetrics(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 accent-primary"
                  />
                  <span>
                    Highlight quantified impact metrics (90% → 30% CPU, &lt;200ms)
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={includeEducation}
                    onChange={(e) => setIncludeEducation(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 accent-primary"
                  />
                  <span>
                    Include education (MSc IT DA-IICT, BCA Gujarat University)
                  </span>
                </label>
              </div>

              <div className="mt-5 flex items-center gap-2.5">
                <Button
                  type="button"
                  onClick={() => void handleGeneratePdf()}
                  disabled={isGenerating || targetRole.trim().length < 2}
                  className="flex-1"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Building PDF...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Download PDF
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleCopyMarkdown()}
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy MD
                    </>
                  )}
                </Button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-[var(--error)]/35 bg-[var(--error-soft)] px-3 py-2 text-xs text-[var(--error)]"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Live Preview Column */}
          <div className="lg:sticky lg:top-20 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
                <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                Live Resume Preview
              </h2>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[11px] text-ink-muted">
                  {pageLayout} · {exportFormat}
                </span>
                <Button
                  type="button"
                  size="sm"
                  disabled={isGenerating || targetRole.trim().length < 2}
                  onClick={() => void handleGeneratePdf()}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download PDF
                </Button>
              </div>
            </div>

            <article className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-container)] p-6 sm:p-8">
              {/* Document Header */}
              <div className="border-b border-[var(--hairline-soft)] pb-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-2xl font-bold tracking-tight text-ink">
                    {generated?.tailored_resume.full_name || "Rahul Khanchandani"}
                  </h3>
                  <span className="text-xs font-medium text-primary">
                    {generated?.tailored_resume.headline || targetRole}
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-ink-muted">
                  {SOCIAL_LINKS.location} · {SOCIAL_LINKS.email} ·{" "}
                  linkedin.com/in/rahul1907 · github.com/Rahul1907
                </p>
              </div>

              {/* Summary */}
              <div className="mt-5">
                <h4 className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                  Summary
                </h4>
                <p className="mt-2 text-xs leading-relaxed text-ink-variant sm:text-[13px]">
                  {generated?.tailored_resume.summary || summaryText}
                </p>
              </div>

              {/* Skills */}
              <div className="mt-5 border-t border-[var(--hairline-soft)] pt-5">
                <h4 className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                  Core Technical Skills
                </h4>
                <div className="mt-2.5 space-y-1.5 rounded-lg border border-[var(--hairline-soft)] bg-[var(--surface-low)] p-3.5 text-xs">
                  {generated
                    ? generated.tailored_resume.skills.map((g) => (
                        <p key={g.category} className="text-ink-variant">
                          <span className="font-semibold text-ink">
                            {g.category}:{" "}
                          </span>
                          {g.items.join(", ")}
                        </p>
                      ))
                    : RESUME_SKILL_GROUPS.map((g) => {
                        const list = g.skills.filter((s) =>
                          selectedSkills.includes(s)
                        );
                        if (list.length === 0) return null;
                        return (
                          <p key={g.id} className="text-ink-variant">
                            <span className="font-semibold text-ink">
                              {g.label}:{" "}
                            </span>
                            {list.join(", ")}
                          </p>
                        );
                      })}
                </div>
              </div>

              {/* Selected Experience & Projects */}
              <div className="mt-5 border-t border-[var(--hairline-soft)] pt-5">
                <h4 className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                  Selected Experience &amp; Projects
                </h4>
                <div className="mt-3 space-y-4">
                  {generated ? (
                    generated.tailored_resume.experience.map((exp, idx) => (
                      <div key={`${exp.company}-${idx}`}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-display text-sm font-semibold text-ink">
                            {exp.company} — {exp.title}
                          </p>
                          <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                            {exp.duration}
                          </span>
                        </div>
                        <ul className="mt-1 space-y-1 text-xs leading-relaxed text-ink-variant">
                          {exp.bullets.map((b, i) => (
                            <li key={i}>• {b}</li>
                          ))}
                        </ul>
                      </div>
                    ))
                  ) : activeProjects.length === 0 ? (
                    <p className="text-xs italic text-ink-muted">
                      Select at least one project on the left to preview.
                    </p>
                  ) : (
                    activeProjects.map((project) => (
                      <div key={project.id}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-display text-sm font-semibold text-ink">
                            {project.company}
                          </p>
                          <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                            {project.duration}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-ink-variant">
                          {project.summary}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Education */}
              {includeEducation && (
                <div className="mt-5 border-t border-[var(--hairline-soft)] pt-5">
                  <h4 className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                    Education
                  </h4>
                  <p className="mt-2 text-xs text-ink-variant">
                    M.Sc. in Information Technology — DA-IICT · B.C.A. — Gujarat
                    University
                  </p>
                </div>
              )}

              {generated && (
                <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-[var(--success)]/35 bg-[var(--success-soft)] px-4 py-3 text-xs text-[var(--success)]">
                  <span>PDF generated: {generated.filename}</span>
                  <a
                    href={getResumeDownloadUrl(generated.download_url)}
                    download={generated.filename}
                    className="font-semibold underline"
                  >
                    Download again
                  </a>
                </div>
              )}
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}
