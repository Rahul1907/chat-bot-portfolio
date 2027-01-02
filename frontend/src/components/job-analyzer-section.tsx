"use client";

import * as React from "react";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FileUp,
  Info,
  Link2,
  Loader2,
  Upload,
} from "lucide-react";

import { TailoredResumePreview } from "@/components/tailored-resume-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  ApiError,
  analyzeJobPdf,
  analyzeJobText,
  analyzeJobUrl,
  generateTailoredResume,
} from "@/lib/api";
import { SAMPLE_JD_TEXT } from "@/lib/portfolio-content";
import type {
  AnalyzeInputMode,
  GenerateResumeResponse,
  JobAnalysisResult,
} from "@/types/portfolio";

const MAX_PDF_BYTES = 10 * 1024 * 1024;

export function JobAnalyzerSection() {
  const textId = React.useId();
  const urlId = React.useId();
  const fileId = React.useId();
  const compareId = React.useId();
  const scoreLabelId = React.useId();

  const [mode, setMode] = React.useState<AnalyzeInputMode>("text");
  const [jdText, setJdText] = React.useState(SAMPLE_JD_TEXT);
  const [jdUrl, setJdUrl] = React.useState("");
  const [pdfFile, setPdfFile] = React.useState<File | null>(null);
  const [includeComparison, setIncludeComparison] = React.useState(false);

  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState("");
  const [result, setResult] = React.useState<JobAnalysisResult | null>(null);

  const [isGeneratingPdf, setIsGeneratingPdf] = React.useState(false);
  const [pdfError, setPdfError] = React.useState<string | null>(null);
  const [generatedResume, setGeneratedResume] =
    React.useState<GenerateResumeResponse | null>(null);

  async function triggerTailoredPdf(analysis: JobAnalysisResult) {
    setPdfError(null);
    setGeneratedResume(null);
    setIsGeneratingPdf(true);
    try {
      const targetRole =
        analysis.suggested_role_title ||
        analysis.source_title ||
        "Senior Full Stack Software Engineer";
      const response = await generateTailoredResume({
        target_role: targetRole,
        analysis_id: analysis.analysis_id,
        job_description: mode === "text" ? jdText.trim() : undefined,
      });
      setGeneratedResume(response);
      setStatusMessage("Tailored PDF resume is ready to download.");
    } catch (err) {
      setPdfError(
        err instanceof ApiError
          ? err.message
          : "Could not automatically build tailored PDF resume."
      );
    } finally {
      setIsGeneratingPdf(false);
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const selected = event.target.files?.[0] ?? null;
    if (!selected) {
      setPdfFile(null);
      return;
    }
    if (
      selected.type !== "application/pdf" &&
      !selected.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Please select a valid PDF file (.pdf).");
      setPdfFile(null);
      event.target.value = "";
      return;
    }
    if (selected.size > MAX_PDF_BYTES) {
      setError("PDF file is larger than 10 MB. Please upload a smaller file.");
      setPdfFile(null);
      event.target.value = "";
      return;
    }
    setPdfFile(selected);
  }

  function handleClear() {
    setJdText("");
    setJdUrl("");
    setPdfFile(null);
    setError(null);
    setResult(null);
    setGeneratedResume(null);
    setPdfError(null);
  }

  function handleLoadSample() {
    setMode("text");
    setJdText(SAMPLE_JD_TEXT);
    setError(null);
  }

  async function handleAnalyze(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setStatusMessage("");

    if (mode === "text" && jdText.trim().length < 20) {
      setError("Please paste a job description (at least 20 characters).");
      return;
    }
    if (mode === "url") {
      try {
        const parsed = new URL(jdUrl.trim());
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          throw new Error("Invalid protocol");
        }
      } catch {
        setError("Please enter a valid http:// or https:// job posting URL.");
        return;
      }
    }
    if (mode === "pdf" && !pdfFile) {
      setError("Please choose a job description PDF to upload.");
      return;
    }

    setIsAnalyzing(true);
    setPdfError(null);
    setGeneratedResume(null);
    setStatusMessage("Analyzing job description against master profile...");

    try {
      let analysis: JobAnalysisResult;
      if (mode === "text") {
        analysis = await analyzeJobText(jdText.trim(), includeComparison);
      } else if (mode === "url") {
        analysis = await analyzeJobUrl(jdUrl.trim(), includeComparison);
      } else {
        analysis = await analyzeJobPdf(pdfFile!, includeComparison);
      }
      setResult(analysis);
      const threshold = analysis.auto_resume_threshold ?? 75;
      const eligible =
        analysis.auto_generate_eligible ??
        analysis.overall_match_score >= threshold;
      setStatusMessage(
        `Analysis complete. Overall match score: ${analysis.overall_match_score} percent.`
      );
      setIsAnalyzing(false);

      if (eligible) {
        void triggerTailoredPdf(analysis);
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to analyze the job description. Please try again.";
      setError(msg);
      setStatusMessage("Analysis failed.");
      setIsAnalyzing(false);
    }
  }

  const canSubmit =
    !isAnalyzing &&
    ((mode === "text" && jdText.trim().length > 0) ||
      (mode === "url" && jdUrl.trim().length > 0) ||
      (mode === "pdf" && pdfFile !== null));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--primary-border)] bg-[var(--primary-soft)] px-3 py-1 text-xs font-medium text-primary">
          <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Recruiter Fit Tool
        </span>
        <span className="hidden font-mono text-xs text-ink-muted sm:inline">
          Rahul Khanchandani · 6+ Years Full Stack
        </span>
      </div>

      <h1 className="mt-4 font-display text-[clamp(2rem,4.5vw,2.75rem)] font-bold leading-[1.12] tracking-[-0.025em] text-ink">
        Job Description Analyzer
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-variant sm:text-[15px]">
        Paste a job description, enter a posting URL, or upload a PDF to compare
        your role requirements directly against Rahul&apos;s verified production
        experience.
      </p>

      {/* 2-Column Split */}
      <div className="mt-9 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Input Card */}
        <form
          onSubmit={handleAnalyze}
          className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-ink">
              <span className="sm:hidden">Job Input</span>
              <span className="hidden sm:inline">Job Requirements Input</span>
            </h2>
            <button
              type="button"
              onClick={handleLoadSample}
              className="rounded-full border border-[var(--hairline)] bg-[var(--surface-low)] px-3 py-1 text-[11px] font-medium text-ink-variant transition-colors hover:border-[var(--primary-border)] hover:text-primary cursor-pointer"
            >
              <span className="sm:hidden">Sample JD</span>
              <span className="hidden sm:inline">Load sample JD</span>
            </button>
          </div>

          <div className="mt-4">
            <Tabs
              value={mode}
              onValueChange={(value) => {
                setMode(value as AnalyzeInputMode);
                setError(null);
              }}
            >
              <TabsList aria-label="Job description input methods">
                <TabsTrigger value="text">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sm:hidden">Text</span>
                  <span className="hidden sm:inline">Paste Text</span>
                </TabsTrigger>
                <TabsTrigger value="url">
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sm:hidden">URL</span>
                  <span className="hidden sm:inline">Job URL</span>
                </TabsTrigger>
                <TabsTrigger value="pdf">
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sm:hidden">PDF</span>
                  <span className="hidden sm:inline">Upload PDF</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="text">
                <label
                  htmlFor={textId}
                  className="mb-2 block text-xs font-medium text-ink-variant"
                >
                  Job description text
                </label>
                <Textarea
                  id={textId}
                  value={jdText}
                  onChange={(e) => setJdText(e.target.value)}
                  placeholder="Paste the full job description including responsibilities, required skills, and nice-to-haves..."
                  rows={10}
                  disabled={isAnalyzing}
                  className="text-xs leading-relaxed sm:text-[13px]"
                />
              </TabsContent>

              <TabsContent value="url">
                <label
                  htmlFor={urlId}
                  className="mb-2 block text-xs font-medium text-ink-variant"
                >
                  Public job posting URL
                </label>
                <Input
                  id={urlId}
                  type="url"
                  value={jdUrl}
                  onChange={(e) => setJdUrl(e.target.value)}
                  placeholder="https://company.com/careers/senior-fullstack-engineer"
                  disabled={isAnalyzing}
                />
                <p className="mt-2 text-[11px] text-ink-muted">
                  The backend fetches and extracts readable text from public
                  http/https job pages.
                </p>
              </TabsContent>

              <TabsContent value="pdf">
                <label
                  htmlFor={fileId}
                  className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--hairline)] bg-[var(--surface-low)] px-6 py-10 text-center transition-colors hover:border-[var(--primary-border)] hover:bg-[var(--surface-high)]/60"
                >
                  <Upload
                    className="mb-3 h-5 w-5 text-primary"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-ink">
                    {pdfFile ? pdfFile.name : "Select a job description PDF"}
                  </span>
                  <span className="mt-1 font-mono text-[11px] text-ink-muted">
                    {pdfFile
                      ? `${(pdfFile.size / 1024).toFixed(0)} KB · click to replace`
                      : "PDF only, up to 10 MB"}
                  </span>
                  <input
                    id={fileId}
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileChange}
                    disabled={isAnalyzing}
                    className="sr-only"
                  />
                </label>
              </TabsContent>
            </Tabs>
          </div>

          <label
            htmlFor={compareId}
            className="mt-4 flex cursor-pointer items-start gap-2.5 text-[11px] text-ink-muted"
          >
            <input
              id={compareId}
              type="checkbox"
              checked={includeComparison}
              onChange={(e) => setIncludeComparison(e.target.checked)}
              disabled={isAnalyzing}
              className="mt-0.5 h-3.5 w-3.5 rounded border-[var(--hairline)] accent-primary"
            />
            <span>
              Compare original Frontend, Backend &amp; Full-Stack resumes
            </span>
          </label>

          <div className="mt-5 flex items-center gap-2.5">
            <Button
              type="submit"
              size="default"
              disabled={!canSubmit}
              className="flex-1"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Analyzing...
                </>
              ) : (
                <>
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  Analyze Role Fit
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={handleClear}
              disabled={isAnalyzing}
            >
              Clear
            </Button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--error)]/35 bg-[var(--error-soft)] px-3.5 py-2.5 text-xs text-[var(--error)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
        </form>

        {/* Right Analysis Results Column */}
        <div className="space-y-4 lg:col-span-7">
          <p role="status" aria-live="polite" className="sr-only">
            {statusMessage}
          </p>

          {!result ? (
            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-container)] p-6 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-ink-muted">
                    Ready to analyze
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-ink">
                    Compare Role Requirements
                  </h2>
                </div>
                <span className="font-mono text-xs text-ink-muted">
                  Auto-PDF ≥ 75%
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink-variant">
                Click <strong className="font-semibold text-ink">Analyze Role Fit</strong>{" "}
                to evaluate the job description against Rahul&apos;s verified
                knowledge base using the live FastAPI backend. You&apos;ll get an
                overall match score, matched skills, adjacent/missing areas, and
                an automatically tailored PDF resume when the fit score reaches
                75% or higher.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--hairline-soft)] bg-[var(--surface-low)] p-3.5">
                  <p className="text-[11px] text-ink-muted">Experience</p>
                  <p className="mt-1 font-display text-sm font-semibold text-ink tabular-nums">
                    6+ Years
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--hairline-soft)] bg-[var(--surface-low)] p-3.5">
                  <p className="text-[11px] text-ink-muted">Location</p>
                  <p className="mt-1 font-display text-sm font-semibold text-ink">
                    Ahmedabad / Remote
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--hairline-soft)] bg-[var(--surface-low)] p-3.5">
                  <p className="text-[11px] text-ink-muted">Source of Truth</p>
                  <p className="mt-1 font-display text-sm font-semibold text-tertiary">
                    3 PDFs Merged
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Score Header Card */}
              <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p
                      id={scoreLabelId}
                      className="text-[11px] font-medium text-ink-muted"
                    >
                      Analysis Result
                    </p>
                    <h2 className="mt-0.5 truncate font-display text-xl font-semibold text-ink">
                      {result.source_title ||
                        result.suggested_role_title ||
                        "Target Role Analysis"}
                    </h2>
                  </div>
                  <div className="flex shrink-0 items-baseline gap-1.5">
                    <span className="font-display text-4xl font-bold text-primary tabular-nums">
                      {result.overall_match_score}%
                    </span>
                    <span className="text-xs text-ink-muted">Role Match</span>
                  </div>
                </div>

                <progress
                  className="match-progress mt-4"
                  value={result.overall_match_score}
                  max={100}
                  aria-labelledby={scoreLabelId}
                />

                {result.summary && (
                  <p className="mt-3 text-xs leading-relaxed text-ink-variant sm:text-[13px]">
                    {result.summary}
                  </p>
                )}

                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[var(--hairline-soft)] bg-[var(--surface-low)] p-3">
                    <p className="text-[11px] text-ink-muted">Matched Skills</p>
                    <p className="mt-0.5 font-display text-sm font-semibold text-ink tabular-nums">
                      {result.matching_skills.length} Direct
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--hairline-soft)] bg-[var(--surface-low)] p-3">
                    <p className="text-[11px] text-ink-muted">Experience</p>
                    <p className="mt-0.5 font-display text-sm font-semibold text-ink tabular-nums">
                      6+ Years
                    </p>
                  </div>
                  <div className="col-span-2 rounded-xl border border-[var(--hairline-soft)] bg-[var(--surface-low)] p-3 sm:col-span-1">
                    <p className="text-[11px] text-ink-muted">Location</p>
                    <p className="mt-0.5 font-display text-sm font-semibold text-ink">
                      Ahmedabad / Remote
                    </p>
                  </div>
                </div>
              </div>

              {/* Auto-generated PDF Status */}
              {isGeneratingPdf && (
                <div className="flex items-center gap-3 rounded-xl border border-[var(--primary-border)] bg-[var(--primary-soft)] px-4 py-3.5 text-xs text-ink">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden="true" />
                  <span>
                    Strong match ({result.overall_match_score}% ≥{" "}
                    {result.auto_resume_threshold ?? 75}%) — building your
                    tailored PDF resume...
                  </span>
                </div>
              )}

              {pdfError && !isGeneratingPdf && (
                <div className="flex flex-col gap-3 rounded-xl border border-[var(--error)]/35 bg-[var(--error-soft)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-[var(--error)]">{pdfError}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void triggerTailoredPdf(result)}
                  >
                    Retry PDF Build
                  </Button>
                </div>
              )}

              {generatedResume && (
                <TailoredResumePreview
                  generated={generatedResume}
                  badgeLabel={`auto-generated (${result.overall_match_score}% match)`}
                />
              )}

              {!isGeneratingPdf &&
                !generatedResume &&
                result.overall_match_score <
                  (result.auto_resume_threshold ?? 75) && (
                  <div className="flex flex-col gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-ink-variant">
                      Match is below the {result.auto_resume_threshold ?? 75}%
                      auto-build threshold. You can still generate a tailored PDF
                      manually.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void triggerTailoredPdf(result)}
                    >
                      Generate PDF Anyway
                    </Button>
                  </div>
                )}

              {/* Stacked Match Breakdown Cards */}
              {result.matching_skills.length > 0 && (
                <article className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
                      <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                      Matching Skills &amp; Core Strengths
                    </h3>
                    <Badge variant="default">Strong Match</Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {result.matching_skills.map((skill) => (
                      <Badge key={skill} variant="outline">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </article>
              )}

              {result.relevant_experience_and_projects.map((item, idx) => (
                <article
                  key={`${item.title}-${idx}`}
                  className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
                      <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                      {item.title}
                    </h3>
                    <Badge variant="default">
                      {item.type === "project" ? "Project Match" : "Strong Match"}
                    </Badge>
                  </div>
                  {item.relevance && (
                    <p className="mt-2 text-xs leading-relaxed text-ink-variant sm:text-[13px]">
                      {item.relevance}
                    </p>
                  )}
                </article>
              ))}

              {result.partial_matches.length > 0 && (
                <article className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
                      <Info className="h-4 w-4 text-tertiary" aria-hidden="true" />
                      Partial / Adjacent Areas
                    </h3>
                    <Badge variant="tertiary">Adjacent</Badge>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-ink-variant sm:text-[13px]">
                    {result.partial_matches.map((item, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="text-tertiary">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              )}

              {result.missing_or_unverified.length > 0 && (
                <article className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
                      <AlertCircle className="h-4 w-4 text-[var(--coral)]" aria-hidden="true" />
                      Missing or Unverified
                    </h3>
                    <Badge variant="dashed">Unverified</Badge>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-ink-variant sm:text-[13px]">
                    {result.missing_or_unverified.map((item, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="text-[var(--coral)]">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              )}

              {result.improvement_suggestions.length > 0 && (
                <article className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5">
                  <h3 className="font-display text-sm font-semibold text-ink">
                    Suggestions for Tailoring Your Application
                  </h3>
                  <ol className="mt-3 space-y-2 text-xs leading-relaxed text-ink-variant sm:text-[13px]">
                    {result.improvement_suggestions.map((suggestion, idx) => (
                      <li key={idx} className="flex gap-3">
                        <span className="font-mono text-primary tabular-nums">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span>{suggestion}</span>
                      </li>
                    ))}
                  </ol>
                </article>
              )}

              {result.resume_comparisons &&
                result.resume_comparisons.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                      Resume Variant Comparison
                    </p>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      {result.resume_comparisons.map((variant) => (
                        <div
                          key={variant.resume_name}
                          className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-4"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <h4 className="truncate text-xs font-semibold text-ink">
                              {variant.resume_name}
                            </h4>
                            <span className="font-display text-lg font-bold text-primary tabular-nums">
                              {variant.match_score}%
                            </span>
                          </div>
                          {variant.notes && (
                            <p className="mt-1.5 text-[11px] leading-relaxed text-ink-muted">
                              {variant.notes}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
