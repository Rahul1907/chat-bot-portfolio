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
} from "@/lib/api";
import type { AnalyzeInputMode, JobAnalysisResult } from "@/types/portfolio";

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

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
    setStatusMessage("Analyzing job description against consolidated resume...");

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
      setStatusMessage(
        `Analysis complete. Overall match score: ${analysis.overall_match_score} percent.`
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to analyze the job description. Please try again.";
      setError(msg);
      setStatusMessage("Analysis failed.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  const canSubmit =
    !isAnalyzing &&
    ((mode === "text" && jdText.trim().length > 0) ||
      (mode === "url" && jdUrl.trim().length > 0) ||
      (mode === "pdf" && pdfFile !== null));

  return (
    <section
      id="analyzer"
      aria-labelledby="analyzer-heading"
      className="border-t border-border"
    >
      <div className="mx-auto max-w-5xl px-6 py-20 sm:py-24">
        <div className="max-w-2xl">
          <p className="font-mono text-xs text-neutral-400">05</p>
          <h2
            id="analyzer-heading"
            className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Job Description Analyzer
          </h2>
          <p className="mt-2 text-sm leading-6 text-neutral-600">
            Recruiters and hiring managers can paste a role description, share a
            job URL, or upload a PDF to evaluate fit against Rahul&apos;s
            consolidated profile.
          </p>
        </div>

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
                Paste Text
              </TabsTrigger>
              <TabsTrigger value="url">
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                Job URL
              </TabsTrigger>
              <TabsTrigger value="pdf">
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                Upload PDF
              </TabsTrigger>
            </TabsList>

            <TabsContent value="text">
              <label
                htmlFor={textId}
                className="mb-2 block text-xs font-medium text-neutral-700"
              >
                Job description text
              </label>
              <Textarea
                id={textId}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Paste the full job description including responsibilities, required skills, and nice-to-haves..."
                rows={7}
                disabled={isAnalyzing}
              />
            </TabsContent>

            <TabsContent value="url">
              <label
                htmlFor={urlId}
                className="mb-2 block text-xs font-medium text-neutral-700"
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
              <p className="mt-2 text-xs text-neutral-500">
                The backend will fetch and parse the job posting page content.
              </p>
            </TabsContent>

            <TabsContent value="pdf">
              <label
                htmlFor={fileId}
                className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 bg-neutral-50/70 px-6 py-10 text-center transition-colors hover:border-neutral-500 hover:bg-neutral-50"
              >
                <Upload
                  className="mb-3 h-5 w-5 text-neutral-500"
                  aria-hidden="true"
                />
                <span className="text-sm font-medium text-foreground">
                  {pdfFile ? pdfFile.name : "Select a job description PDF"}
                </span>
                <span className="mt-1 text-xs text-neutral-500">
                  {pdfFile
                    ? `${(pdfFile.size / 1024).toFixed(0)} KB · Click to replace`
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

          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <label
              htmlFor={compareId}
              className="flex cursor-pointer items-start gap-2.5 text-xs text-neutral-600"
            >
              <input
                id={compareId}
                type="checkbox"
                checked={includeComparison}
                onChange={(e) => setIncludeComparison(e.target.checked)}
                disabled={isAnalyzing}
                className="mt-0.5 h-4 w-4 rounded border-neutral-300 accent-neutral-900"
              />
              <span>
                Also compare against original frontend, backend, and full-stack
                resumes{" "}
                <span className="text-neutral-400">
                  (optional — analyzer only)
                </span>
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
            className="mt-6 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Analysis Results */}
        {result && (
          <div className="mt-10 space-y-8 border-t border-border pt-10">
            {/* Match Score Overview */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-4">
                <p
                  id={scoreLabelId}
                  className="font-mono text-xs uppercase tracking-wider text-neutral-500"
                >
                  Overall Match Score
                </p>
                <p className="mt-1 font-mono text-5xl font-semibold tracking-tight text-foreground tabular-nums">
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
                  <p className="text-xs font-medium text-neutral-500">
                    Role: {result.source_title}
                  </p>
                )}
                {result.summary && (
                  <p className="text-sm leading-6 text-neutral-600">
                    {result.summary}
                  </p>
                )}
              </div>
            </div>

            {/* Requirement Breakdown (clean 3-column hairline grid) */}
            <div className="grid grid-cols-1 gap-8 border-t border-border pt-8 md:grid-cols-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <CheckCircle2 className="h-4 w-4 text-foreground" aria-hidden="true" />
                  Matching Skills
                </h3>
                {result.matching_skills.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {result.matching_skills.map((skill) => (
                      <Badge key={skill} variant="default">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-neutral-400">
                    No direct matches reported.
                  </p>
                )}
              </div>

              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <MinusCircle className="h-4 w-4 text-neutral-500" aria-hidden="true" />
                  Partially Matching
                </h3>
                {result.partial_matches.length > 0 ? (
                  <ul className="mt-3 space-y-2 text-sm text-neutral-700">
                    {result.partial_matches.map((item, idx) => (
                      <li key={idx} className="border-l border-neutral-300 pl-3">
                        {item}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-neutral-400">
                    None flagged.
                  </p>
                )}
              </div>

              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <HelpCircle className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                  Missing / Unverified
                </h3>
                {result.missing_or_unverified.length > 0 ? (
                  <ul className="mt-3 space-y-2 text-sm text-neutral-600">
                    {result.missing_or_unverified.map((item, idx) => (
                      <li key={idx} className="border-l border-dashed border-neutral-300 pl-3">
                        {item}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-neutral-400">
                    No missing requirements detected.
                  </p>
                )}
              </div>
            </div>

            {/* Relevant Experience & Projects + Suggestions */}
            <div className="grid grid-cols-1 gap-8 border-t border-border pt-8 md:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Relevant Experience &amp; Projects
                </h3>
                {result.relevant_experience_and_projects.length > 0 ? (
                  <ul className="mt-4 divide-y divide-border border-t border-border">
                    {result.relevant_experience_and_projects.map((item, idx) => (
                      <li key={idx} className="py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-foreground">
                            {item.title}
                          </span>
                          <Badge variant="subtle" className="capitalize">
                            {item.type}
                          </Badge>
                        </div>
                        {item.relevance && (
                          <p className="mt-1 text-sm text-neutral-600">
                            {item.relevance}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-neutral-400">
                    No specific experience or project highlights returned.
                  </p>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Suggestions for Improving Application
                </h3>
                {result.improvement_suggestions.length > 0 ? (
                  <ol className="mt-4 space-y-2.5 text-sm leading-6 text-neutral-700">
                    {result.improvement_suggestions.map((suggestion, idx) => (
                      <li key={idx} className="flex gap-3">
                        <span className="font-mono text-xs text-neutral-400 tabular-nums pt-0.5">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span>{suggestion}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 text-sm text-neutral-400">
                    No additional suggestions returned.
                  </p>
                )}
              </div>
            </div>

            {/* Optional comparison against original Frontend / Backend / Full-Stack resumes */}
            {result.resume_comparisons && result.resume_comparisons.length > 0 && (
              <div className="border-t border-border pt-8">
                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-foreground">
                    Comparison Against Original Resume Versions
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500">
                    Shown strictly for job-description tailoring. The AI chatbot
                    always uses the single consolidated knowledge base.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {result.resume_comparisons.map((variant) => (
                    <Card key={variant.resume_name}>
                      <CardContent className="p-5 sm:p-5">
                        <div className="flex items-baseline justify-between gap-2">
                          <h4 className="text-sm font-semibold text-foreground">
                            {variant.resume_name}
                          </h4>
                          <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                            {variant.match_score}%
                          </span>
                        </div>

                        {variant.notes && (
                          <p className="mt-2 text-xs leading-5 text-neutral-500">
                            {variant.notes}
                          </p>
                        )}

                        {variant.strengths.length > 0 && (
                          <div className="mt-3">
                            <p className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                              Strengths
                            </p>
                            <ul className="mt-1 space-y-1 text-xs text-neutral-700">
                              {variant.strengths.map((s, idx) => (
                                <li key={idx}>• {s}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {variant.gaps.length > 0 && (
                          <div className="mt-3">
                            <p className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                              Gaps
                            </p>
                            <ul className="mt-1 space-y-1 text-xs text-neutral-500">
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
    </section>
  );
}
