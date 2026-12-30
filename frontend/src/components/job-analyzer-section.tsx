"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  HelpCircle,
  Link2,
  Loader2,
  MinusCircle,
  Sparkles,
  Upload,
} from "lucide-react";

import { TailoredResumePreview } from "@/components/tailored-resume-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  ApiError,
  analyzeJobPdf,
  analyzeJobText,
  analyzeJobUrl,
  generateTailoredResume,
} from "@/lib/api";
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
  const [jdText, setJdText] = React.useState("");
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

      // Automatically build a tailored ReportLab PDF when match score >= threshold (75%).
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
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#58a6ff]">
        {"// jd analyzer"}
      </p>
      <h1 className="mt-2 font-display text-[clamp(26px,4vw,40px)] font-bold leading-[1.15] tracking-[-0.02em] text-[#e6edf3]">
        Job Description Analyzer
      </h1>
      <p className="mt-2 max-w-2xl font-mono text-xs leading-6 text-[#8b949e]">
        Paste a role description, enter a public job URL, or upload a PDF to
        evaluate fit against Rahul&apos;s consolidated knowledge base.
      </p>

      <form onSubmit={handleAnalyze} className="mt-8">
        <Tabs
          value={mode}
          onValueChange={(value) => {
            setMode(value as AnalyzeInputMode);
            setError(null);
          }}
        >
          <TabsList aria-label="Job description input methods">
            <TabsTrigger value="text">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              paste text
            </TabsTrigger>
            <TabsTrigger value="url">
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              job url
            </TabsTrigger>
            <TabsTrigger value="pdf">
              <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
              upload pdf
            </TabsTrigger>
          </TabsList>

          <TabsContent value="text">
            <label
              htmlFor={textId}
              className="mb-2 block font-mono text-[11px] text-[#8b949e]"
            >
              job_description
            </label>
            <Textarea
              id={textId}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste the full job description including responsibilities, required skills, and nice-to-haves..."
              rows={8}
              disabled={isAnalyzing}
            />
          </TabsContent>

          <TabsContent value="url">
            <label
              htmlFor={urlId}
              className="mb-2 block font-mono text-[11px] text-[#8b949e]"
            >
              public_job_url
            </label>
            <Input
              id={urlId}
              type="url"
              value={jdUrl}
              onChange={(e) => setJdUrl(e.target.value)}
              placeholder="https://company.com/careers/senior-fullstack-engineer"
              disabled={isAnalyzing}
            />
            <p className="mt-2 font-mono text-[11px] text-[#484f58]">
              Backend fetches and extracts readable text from public http/https
              pages.
            </p>
          </TabsContent>

          <TabsContent value="pdf">
            <label
              htmlFor={fileId}
              className="flex cursor-pointer flex-col items-center justify-center rounded-[8px] border border-dashed border-[#21262d] bg-[#0d1117] px-6 py-10 text-center transition-colors hover:border-[#58a6ff]/60 hover:bg-[#161b22]"
            >
              <Upload
                className="mb-3 h-5 w-5 text-[#58a6ff]"
                aria-hidden="true"
              />
              <span className="font-mono text-xs font-medium text-[#e6edf3]">
                {pdfFile ? pdfFile.name : "select a job description pdf"}
              </span>
              <span className="mt-1 font-mono text-[11px] text-[#484f58]">
                {pdfFile
                  ? `${(pdfFile.size / 1024).toFixed(0)} KB · click to replace`
                  : "pdf only, up to 10 mb"}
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

        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <label
            htmlFor={compareId}
            className="flex cursor-pointer items-start gap-2.5 font-mono text-[11px] text-[#8b949e]"
          >
            <input
              id={compareId}
              type="checkbox"
              checked={includeComparison}
              onChange={(e) => setIncludeComparison(e.target.checked)}
              disabled={isAnalyzing}
              className="mt-0.5 h-4 w-4 rounded border-[#21262d] bg-[#0d1117] accent-[#58a6ff]"
            />
            <span>
              also compare original frontend, backend &amp; full-stack resumes{" "}
              <span className="text-[#484f58]">(analyzer only)</span>
            </span>
          </label>

          <Button type="submit" size="lg" disabled={!canSubmit}>
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Analyzing...
              </>
            ) : (
              "Analyze"
            )}
          </Button>
        </div>
      </form>

      <p role="status" aria-live="polite" className="sr-only">
        {statusMessage}
      </p>

      {error && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-[8px] border border-[#f85149]/35 bg-[#f85149]/10 px-4 py-3 font-mono text-xs text-[#ffa198]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="mt-10 space-y-8 border-t border-[#21262d] pt-10">
          {/* Score bar */}
          <div className="grid grid-cols-1 gap-6 rounded-[8px] border border-[#21262d] bg-[#0d1117] p-6 sm:grid-cols-12 sm:items-center">
            <div className="sm:col-span-4">
              <p
                id={scoreLabelId}
                className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#484f58]"
              >
                {"// overall match score"}
              </p>
              <p className="mt-1 font-display text-5xl font-extrabold tracking-tight text-[#58a6ff] tabular-nums">
                {result.overall_match_score}%
              </p>
            </div>
            <div className="space-y-3 sm:col-span-8">
              <progress
                className="match-progress"
                value={result.overall_match_score}
                max={100}
                aria-labelledby={scoreLabelId}
              />
              {result.source_title && (
                <p className="font-mono text-[11px] text-[#58a6ff]">
                  role: {result.source_title}
                </p>
              )}
              {result.summary && (
                <p className="font-mono text-xs leading-6 text-[#8b949e]">
                  {result.summary}
                </p>
              )}
            </div>
          </div>

          {/* Auto-triggered tailored PDF resume (>= 75% match) or manual build option */}
          {isGeneratingPdf && (
            <div className="flex items-center gap-3 rounded-[8px] border border-[#58a6ff]/35 bg-[#58a6ff]/[0.07] px-5 py-4 font-mono text-xs text-[#e6edf3]">
              <Loader2
                className="h-4 w-4 shrink-0 animate-spin text-[#58a6ff]"
                aria-hidden="true"
              />
              <span>
                Strong match ({result.overall_match_score}% ≥{" "}
                {result.auto_resume_threshold ?? 75}%) — automatically building
                your tailored PDF resume with ReportLab...
              </span>
            </div>
          )}

          {pdfError && !isGeneratingPdf && (
            <div className="flex flex-col gap-3 rounded-[8px] border border-[#f85149]/35 bg-[#f85149]/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-mono text-xs text-[#ffa198]">{pdfError}</p>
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
            result.overall_match_score < (result.auto_resume_threshold ?? 75) && (
              <div className="flex flex-col gap-3 rounded-[8px] border border-[#21262d] bg-[#0d1117] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="font-mono text-xs text-[#8b949e]">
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

          {/* 3-column breakdown */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-[8px] border border-[#21262d] bg-[#0d1117] p-5">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#e6edf3]">
                <CheckCircle2
                  className="h-4 w-4 text-[#3fb950]"
                  aria-hidden="true"
                />
                Matching Skills
              </h2>
              {result.matching_skills.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {result.matching_skills.map((skill) => (
                    <Badge key={skill} variant="secondary">
                      {skill}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="mt-3 font-mono text-xs text-[#484f58]">
                  no direct matches reported
                </p>
              )}
            </div>

            <div className="rounded-[8px] border border-[#21262d] bg-[#0d1117] p-5">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#e6edf3]">
                <MinusCircle
                  className="h-4 w-4 text-[#58a6ff]"
                  aria-hidden="true"
                />
                Partially Matching
              </h2>
              {result.partial_matches.length > 0 ? (
                <ul className="mt-3 space-y-2 font-mono text-xs text-[#8b949e]">
                  {result.partial_matches.map((item, idx) => (
                    <li key={idx} className="border-l border-[#58a6ff]/40 pl-2.5">
                      {item}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 font-mono text-xs text-[#484f58]">
                  none flagged
                </p>
              )}
            </div>

            <div className="rounded-[8px] border border-[#21262d] bg-[#0d1117] p-5">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#e6edf3]">
                <HelpCircle
                  className="h-4 w-4 text-[#f78166]"
                  aria-hidden="true"
                />
                Missing / Unverified
              </h2>
              {result.missing_or_unverified.length > 0 ? (
                <ul className="mt-3 space-y-2 font-mono text-xs text-[#8b949e]">
                  {result.missing_or_unverified.map((item, idx) => (
                    <li
                      key={idx}
                      className="border-l border-dashed border-[#f78166]/45 pl-2.5"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 font-mono text-xs text-[#484f58]">
                  no missing requirements detected
                </p>
              )}
            </div>
          </div>

          {/* Relevant experience & suggestions */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-[8px] border border-[#21262d] bg-[#0d1117] p-5">
              <h2 className="font-display text-sm font-bold text-[#e6edf3]">
                Relevant Experience &amp; Projects
              </h2>
              {result.relevant_experience_and_projects.length > 0 ? (
                <ul className="mt-4 divide-y divide-[#21262d] border-t border-[#21262d]">
                  {result.relevant_experience_and_projects.map((item, idx) => (
                    <li key={idx} className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-medium text-[#e6edf3]">
                          {item.title}
                        </span>
                        <Badge variant="subtle">{item.type}</Badge>
                      </div>
                      {item.relevance && (
                        <p className="mt-1 font-mono text-[11px] leading-5 text-[#8b949e]">
                          {item.relevance}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 font-mono text-xs text-[#484f58]">
                  none returned
                </p>
              )}
            </div>

            <div className="rounded-[8px] border border-[#21262d] bg-[#0d1117] p-5">
              <h2 className="font-display text-sm font-bold text-[#e6edf3]">
                Suggestions for Improving Application
              </h2>
              {result.improvement_suggestions.length > 0 ? (
                <ol className="mt-4 space-y-2.5 font-mono text-xs leading-6 text-[#8b949e]">
                  {result.improvement_suggestions.map((suggestion, idx) => (
                    <li key={idx} className="flex gap-3">
                      <span className="text-[#58a6ff] tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span>{suggestion}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 font-mono text-xs text-[#484f58]">
                  no additional suggestions returned
                </p>
              )}
            </div>
          </div>

          {/* Optional comparison against original PDFs */}
          {result.resume_comparisons && result.resume_comparisons.length > 0 && (
            <div className="border-t border-[#21262d] pt-8">
              <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#58a6ff]">
                {"// resume_variant_comparison"}
              </p>
              <p className="mt-1.5 font-mono text-[11px] text-[#484f58]">
                Shown strictly for job-description tailoring. The AI chatbot
                always uses the single consolidated knowledge base.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                {result.resume_comparisons.map((variant) => (
                  <Card key={variant.resume_name}>
                    <CardContent className="p-5 sm:p-5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="truncate font-mono text-xs font-medium text-[#e6edf3]">
                          {variant.resume_name}
                        </h3>
                        <span className="font-display text-lg font-bold text-[#58a6ff] tabular-nums">
                          {variant.match_score}%
                        </span>
                      </div>

                      {variant.notes && (
                        <p className="mt-2 font-mono text-[11px] leading-5 text-[#8b949e]">
                          {variant.notes}
                        </p>
                      )}

                      {variant.strengths.length > 0 && (
                        <div className="mt-3">
                          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#3fb950]">
                            strengths
                          </p>
                          <ul className="mt-1 space-y-1 font-mono text-[11px] text-[#e6edf3]/85">
                            {variant.strengths.map((s, idx) => (
                              <li key={idx}>▸ {s}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {variant.gaps.length > 0 && (
                        <div className="mt-3">
                          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#f78166]">
                            gaps
                          </p>
                          <ul className="mt-1 space-y-1 font-mono text-[11px] text-[#8b949e]">
                            {variant.gaps.map((g, idx) => (
                              <li key={idx}>• {g}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
