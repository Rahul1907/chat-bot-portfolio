"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ArrowUp,
  Briefcase,
  Code2,
  Cpu,
  Download,
  FileDown,
  FileSearch,
  FileText,
  FolderGit2,
  Gauge,
  Loader2,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  User,
} from "lucide-react";

import { usePortfolio } from "@/components/portfolio-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useVoiceInput } from "@/hooks/use-voice-input";
import {
  ApiError,
  generateTailoredResume,
  getResumeDownloadUrl,
} from "@/lib/api";
import {
  FEATURED_WORK,
  LANDING_PROMPTS,
  PROJECT_CATEGORIES,
  type WorkCategoryId,
} from "@/lib/portfolio-content";
import { cn } from "@/lib/utils";
import type { GenerateResumeResponse } from "@/types/portfolio";

const CHAT_TOPICS = [
  {
    id: "overview",
    label: "Overview",
    prompt:
      "Summarize Rahul's core skills, engineering experience, and flagship projects.",
  },
  {
    id: "backend",
    label: "Backend & AWS",
    prompt:
      "Detail Rahul's backend architecture, AWS SQS pipeline, GraphQL, and Redis JWT auth experience.",
  },
  {
    id: "frontend",
    label: "Frontend & Next.js",
    prompt:
      "Explain Rahul's React, Next.js Core Web Vitals optimization, and React-Flow work.",
  },
  {
    id: "tooling",
    label: "Testing & AI",
    prompt:
      "How does Rahul use Jest TDD, Sentry, Pino, Claude, and OpenAI Codex in production?",
  },
] as const;

const WORKSPACE_SHORTCUTS = [
  { href: "/about", label: "Editorial & About", icon: User, desc: "Story & interactive chapters" },
  { href: "/projects", label: "AWS SQS Case Study", icon: FolderGit2, desc: "90% → 30% CPU deep dive" },
  { href: "/skills", label: "Technical Stack", icon: Code2, desc: "Categorized skill matrix" },
  { href: "/resume", label: "Resume Builder", icon: FileDown, desc: "Tailored ReportLab PDF" },
  { href: "/analyzer", label: "JD Analyzer", icon: FileSearch, desc: "Role fit scoring" },
  { href: "/experience", label: "Experience", icon: Briefcase, desc: "6+ year career timeline" },
] as const;

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function getCategoryIcon(id: Exclude<WorkCategoryId, "all">) {
  if (id === "backend") return <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />;
  if (id === "frontend") return <Gauge className="h-4 w-4 text-primary" aria-hidden="true" />;
  return <Sparkles className="h-4 w-4 text-tertiary" aria-hidden="true" />;
}

/** Lightweight safe formatter for assistant markdown bullets & bold emphasis */
function renderFormattedText(content: string) {
  const paragraphs = content.split(/\n{2,}/);
  return paragraphs.map((block, bIdx) => {
    const lines = block.split("\n");
    const isList = lines.every((l) => /^\s*([-*•]|\d+\.)\s+/.test(l) || !l.trim());
    if (isList && lines.some((l) => l.trim())) {
      return (
        <ul key={bIdx} className="my-2 space-y-1.5 pl-4 list-disc marker:text-primary">
          {lines
            .filter((l) => l.trim())
            .map((line, lIdx) => (
              <li key={lIdx} className="leading-relaxed">
                {renderInlineTokens(line.replace(/^\s*([-*•]|\d+\.)\s+/, ""))}
              </li>
            ))}
        </ul>
      );
    }
    return (
      <p key={bIdx} className={bIdx > 0 ? "mt-3 leading-relaxed" : "leading-relaxed"}>
        {lines.map((line, lIdx) => (
          <React.Fragment key={lIdx}>
            {lIdx > 0 && <br />}
            {renderInlineTokens(line)}
          </React.Fragment>
        ))}
      </p>
    );
  });
}

function renderInlineTokens(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={i}
          className="rounded-md border border-[var(--hairline-soft)] bg-[var(--surface-low)] px-1.5 py-0.5 font-mono text-[12px] text-primary"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export function ChatView() {
  const {
    apiOnline,
    messages,
    isSending,
    lastError,
    lastFailedPrompt,
    sendMessage,
    resetChat,
  } = usePortfolio();

  const inputId = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  const [input, setInput] = React.useState("");
  const inputRef = React.useRef(input);
  React.useEffect(() => {
    inputRef.current = input;
  }, [input]);

  const [activeCategory, setActiveCategory] = React.useState<WorkCategoryId>("all");
  const [mobileSection, setMobileSection] = React.useState<"categories" | "work">("categories");

  const voice = useVoiceInput({
    onTranscript: setInput,
    getInitialText: () => inputRef.current,
  });

  const [generatedByMsg, setGeneratedByMsg] = React.useState<
    Record<string, GenerateResumeResponse>
  >({});
  const [generatingMsgId, setGeneratingMsgId] = React.useState<string | null>(null);
  const [resumeActionError, setResumeActionError] = React.useState<Record<string, string>>({});

  async function handleChatResumeGenerate(msgId: string, role: string) {
    setGeneratingMsgId(msgId);
    setResumeActionError((prev) => ({ ...prev, [msgId]: "" }));
    try {
      const res = await generateTailoredResume({ target_role: role });
      setGeneratedByMsg((prev) => ({ ...prev, [msgId]: res }));
    } catch (err) {
      setResumeActionError((prev) => ({
        ...prev,
        [msgId]: err instanceof ApiError ? err.message : "Could not generate resume PDF.",
      }));
    } finally {
      setGeneratingMsgId(null);
    }
  }

  // Auto-resize composer textarea up to 160px
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  // Keep newest message visible inside the chat scroll region
  React.useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, isSending]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (voice.isListening) voice.stop();
    voice.clearError();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput("");
    await sendMessage(trimmed);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      formRef.current?.requestSubmit();
    }
  }

  function handleAskPrompt(prompt: string) {
    if (voice.isListening) voice.stop();
    voice.clearError();
    setInput("");
    void sendMessage(prompt);
  }

  const filteredWork = React.useMemo(() => {
    if (activeCategory === "all") return FEATURED_WORK;
    return FEATURED_WORK.filter((w) => w.category === activeCategory);
  }, [activeCategory]);

  const isEmpty = messages.length === 0;

  const composerCard = (compact = false) => (
    <form ref={formRef} onSubmit={handleSubmit} className="w-full">
      <label htmlFor={inputId} className="sr-only">
        Ask a question about Rahul Khanchandani&apos;s engineering work
      </label>
      <div
        className={cn(
          "rounded-2xl border bg-[var(--surface-container)] transition-colors duration-150",
          voice.isListening
            ? "border-[var(--error)]/70"
            : "border-[var(--hairline)] focus-within:border-[var(--primary-border)]",
          compact ? "p-3 sm:p-3.5" : "p-4 sm:p-5"
        )}
      >
        <textarea
          ref={textareaRef}
          id={inputId}
          value={input}
          onChange={(e) => {
            if (voice.error) voice.clearError();
            setInput(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          rows={compact ? 1 : 2}
          disabled={isSending}
          placeholder={
            voice.isListening
              ? "Listening... speak your question now"
              : "Ask about Rahul's AWS SQS pipeline, GraphQL over-fetching reduction, or React-Flow workflows..."
          }
          className={cn(
            "w-full resize-none bg-transparent text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:outline-none disabled:opacity-50",
            compact ? "min-h-[38px] max-h-32" : "min-h-[56px] max-h-40"
          )}
        />

        <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--hairline-soft)] pt-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {voice.isListening ? (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 truncate font-mono text-[11px] text-[var(--error)]"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-[var(--error)] animate-pulse"
                  aria-hidden="true"
                />
                Listening · {formatElapsed(voice.elapsedSeconds)}
              </span>
            ) : (
              <span className="truncate font-mono text-[11px] text-ink-muted">
                {compact ? "Tap send or press Enter" : "Instant answers from Rahul's resume"}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={voice.toggle}
              disabled={isSending || !voice.isSupported}
              aria-label={voice.isListening ? "Stop voice recording" : "Start voice recording"}
              aria-pressed={voice.isListening}
              title={
                !voice.isSupported
                  ? "Voice input requires Chrome, Edge, or Safari"
                  : voice.isListening
                    ? "Stop recording"
                    : "Speak your question"
              }
              className={cn(
                "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40",
                voice.isListening
                  ? "border-[var(--error)]/60 bg-[var(--error-soft)] text-[var(--error)]"
                  : "border-[var(--hairline)] bg-[var(--surface-low)] text-ink-muted hover:border-[var(--primary-border)] hover:text-primary"
              )}
            >
              {voice.isListening ? (
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              ) : (
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-[var(--on-primary)] transition-opacity duration-150 hover:opacity-90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {voice.error && (
        <p
          role="alert"
          className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[var(--error)]/30 bg-[var(--error-soft)] px-3 py-1.5 font-mono text-[11px] text-[var(--error)]"
        >
          <span>{voice.error}</span>
          <button
            type="button"
            onClick={voice.clearError}
            className="shrink-0 underline hover:opacity-80 cursor-pointer"
          >
            Dismiss
          </button>
        </p>
      )}
    </form>
  );

  /* ------------------------------------------------------------------------ */
  /* LANDING STATE — matches ai_portfolio_landing & _mobile                   */
  /* ------------------------------------------------------------------------ */
  if (isEmpty) {
    return (
      <div className="w-full">
        {/* Centered Hero + Prompt Composer */}
        <section className="bg-hero-glow px-4 pb-12 pt-14 sm:px-6 sm:pb-16 sm:pt-20 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--primary-border)] bg-[var(--primary-soft)] px-3.5 py-1 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Portfolio Assistant ·{" "}
                {apiOnline === false ? "Offline Preview" : "Online"}
              </span>
            </div>

            <h1 className="mt-5 font-display text-[clamp(2rem,4.6vw,3.1rem)] font-semibold leading-[1.12] tracking-[-0.025em] text-ink">
              Ask about my engineering &amp; AI work before you explore
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-ink-variant sm:text-[15px]">
              Senior Full Stack Software Developer with 6+ years building scalable
              React, Next.js, TypeScript, and Node.js applications—cutting peak
              CPU from 90% to 30% and shipping sub-200ms analytics.
            </p>

            <div className="mt-8 text-left">{composerCard(false)}</div>

            {/* Suggested Prompt Pills */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {LANDING_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={isSending}
                  onClick={() => handleAskPrompt(item.prompt)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer disabled:opacity-50",
                    item.featured
                      ? "border-[var(--primary-border)] bg-[var(--primary-soft)] text-primary hover:bg-[var(--primary)]/20"
                      : "border-[var(--hairline)] bg-[var(--surface-container)] text-ink-variant hover:border-[var(--primary-border)] hover:text-ink"
                  )}
                >
                  {item.featured && (
                    <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Mobile Segmented Control (Categories | Key Work) */}
        <div className="mx-auto max-w-6xl px-4 pb-4 sm:hidden">
          <div className="flex rounded-full border border-[var(--hairline)] bg-[var(--surface-low)] p-1">
            <button
              type="button"
              onClick={() => {
                setMobileSection("categories");
                document.getElementById("categories")?.scrollIntoView({ behavior: "smooth" });
              }}
              className={cn(
                "flex-1 rounded-full py-1.5 text-xs font-medium transition-colors cursor-pointer",
                mobileSection === "categories"
                  ? "bg-[var(--surface-container)] text-ink shadow-xs"
                  : "text-ink-muted"
              )}
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileSection("work");
                document.getElementById("selected-work")?.scrollIntoView({ behavior: "smooth" });
              }}
              className={cn(
                "flex-1 rounded-full py-1.5 text-xs font-medium transition-colors cursor-pointer",
                mobileSection === "work"
                  ? "bg-[var(--surface-container)] text-ink shadow-xs"
                  : "text-ink-muted"
              )}
            >
              Key Work
            </button>
          </div>
        </div>

        {/* Project Categories */}
        <section
          id="categories"
          className="mx-auto max-w-6xl scroll-mt-20 px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[26px]">
                Project Categories
              </h2>
              <p className="mt-1 text-xs text-ink-muted sm:text-sm">
                Select a focus area to filter key work below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                activeCategory === "all"
                  ? "border-[var(--hairline)] bg-[var(--surface-container)] text-ink"
                  : "border-[var(--primary-border)] bg-[var(--primary-soft)] text-primary"
              )}
            >
              Show all work
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {PROJECT_CATEGORIES.map((cat) => {
              const selected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setActiveCategory((prev) => (prev === cat.id ? "all" : cat.id))
                  }
                  aria-pressed={selected}
                  className={cn(
                    "group flex flex-col rounded-xl border p-5 text-left transition-all duration-150 cursor-pointer",
                    selected
                      ? "border-[var(--primary-border)] bg-[var(--primary-soft)]"
                      : "border-[var(--hairline)] bg-[var(--surface-container)] hover:border-[var(--primary-border)] hover:bg-[var(--surface-high)]/60"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {getCategoryIcon(cat.id)}
                      <h3 className="font-display text-[15px] font-semibold text-ink">
                        {cat.title}
                      </h3>
                    </div>
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {cat.count}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-ink-variant sm:text-[13px]">
                    {cat.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Key Work */}
        <section
          id="selected-work"
          className="mx-auto max-w-6xl scroll-mt-20 px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[26px]">
                Key Work
              </h2>
              <p className="mt-1 text-xs text-ink-muted sm:text-sm">
                {activeCategory === "all"
                  ? "Showing all featured projects and production systems."
                  : `Filtered by ${PROJECT_CATEGORIES.find((c) => c.id === activeCategory)?.title}.`}
              </p>
            </div>
            <Link
              href="/projects"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View case study
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredWork.map((work) => (
              <article
                key={work.id}
                className="flex flex-col rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-5 transition-colors duration-150 hover:border-[var(--primary-border)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={work.caseStudyHref}
                      className="font-display text-[17px] font-semibold leading-snug text-ink transition-colors hover:text-primary"
                    >
                      {work.title}
                    </Link>
                    <p className="mt-1 font-mono text-[11px] font-medium text-primary">
                      {work.stack}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[var(--hairline)] bg-[var(--surface-low)] px-2.5 py-1 font-mono text-[11px] font-medium text-ink-variant tabular-nums">
                    {work.metric}
                  </span>
                </div>

                <p className="mt-3 flex-1 text-[13px] leading-relaxed text-ink-variant">
                  {work.description}
                </p>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--hairline-soft)] pt-3.5">
                  <span className="text-[11px] text-ink-muted">
                    {work.categoryLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAskPrompt(work.askPrompt)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface-low)] px-3 py-1 text-xs font-medium text-ink transition-colors hover:border-[var(--primary-border)] hover:text-primary cursor-pointer"
                  >
                    <span>Ask AI about this</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Explore Dedicated Views */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          <div className="border-t border-[var(--hairline-soft)] pt-10">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
              {"// explore portfolio views"}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {WORKSPACE_SHORTCUTS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex flex-col gap-1.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-3.5 transition-colors hover:border-[var(--primary-border)] hover:bg-[var(--surface-high)]/60"
                  >
                    <Icon
                      className="h-4 w-4 text-primary"
                      aria-hidden="true"
                    />
                    <span className="font-display text-xs font-semibold text-ink">
                      {item.label}
                    </span>
                    <span className="text-[11px] leading-snug text-ink-muted">
                      {item.desc}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    );
  }

  /* ------------------------------------------------------------------------ */
  /* ACTIVE CHAT STATE — matches ai_portfolio_home_mobile (+ desktop scale)   */
  /* ------------------------------------------------------------------------ */
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-surface">
      {/* Quick Category Pills Bar */}
      <div className="shrink-0 border-b border-[var(--hairline-soft)] bg-[var(--surface-lowest)]/60">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
            {CHAT_TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                disabled={isSending}
                onClick={() => handleAskPrompt(topic.prompt)}
                className="shrink-0 rounded-full border border-[var(--hairline)] bg-[var(--surface-container)] px-3.5 py-1.5 text-xs font-medium text-ink-variant transition-colors hover:border-[var(--primary-border)] hover:text-ink cursor-pointer disabled:opacity-50"
              >
                {topic.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={resetChat}
            className="hidden shrink-0 items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface-container)] px-3 py-1.5 text-xs font-medium text-ink-variant transition-colors hover:text-ink cursor-pointer sm:inline-flex"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            New chat
          </button>
        </div>
      </div>

      {/* Scrollable Transcript */}
      <div
        ref={scrollRef}
        aria-live="polite"
        aria-label="Conversation history"
        className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          {messages.map((msg, msgIndex) => (
            <div
              key={msg.id}
              className={cn(
                "flex w-full flex-col",
                msg.role === "user" ? "items-end" : "items-start"
              )}
            >
              {msg.role === "user" ? (
                <div className="max-w-[88%] rounded-2xl border border-[var(--hairline)] bg-[var(--surface-container)] px-4 py-3 text-sm leading-relaxed text-ink sm:max-w-[75%]">
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                </div>
              ) : (
                <div className="w-full space-y-3">
                  {/* Assistant Header */}
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--primary-border)] bg-[var(--primary-soft)] text-primary">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="font-display text-sm font-semibold text-ink">
                      Rahul AI
                    </span>
                  </div>

                  {/* Body */}
                  <div
                    className={cn(
                      "text-sm text-ink-variant",
                      msg.error &&
                        "rounded-xl border border-[var(--error)]/35 bg-[var(--error-soft)] px-4 py-3 text-[var(--error)]"
                    )}
                  >
                    {msg.error && (
                      <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold">
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Request failed</span>
                      </div>
                    )}
                    <div className="break-words">
                      {msg.content ? renderFormattedText(msg.content) : null}
                      {msg.isStreaming && (
                        <span className="terminal-cursor ml-1" aria-hidden="true" />
                      )}
                    </div>
                  </div>

                  {/* Verified Stack Chip Row + Related Project Cards on first assistant response */}
                  {!msg.error && !msg.isStreaming && msgIndex === 1 && (
                    <div className="space-y-3 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="default">TypeScript · React · Next.js</Badge>
                        <Badge variant="outline">Node.js · GraphQL · Socket.IO</Badge>
                        <Badge variant="outline">AWS SQS · MongoDB · Redis</Badge>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {FEATURED_WORK.slice(0, 2).map((proj) => (
                          <Link
                            key={proj.id}
                            href={proj.caseStudyHref}
                            className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] p-4 transition-colors hover:border-[var(--primary-border)]"
                          >
                            <p className="font-display text-sm font-semibold text-ink">
                              {proj.title}
                            </p>
                            <p className="mt-1 font-mono text-[11px] text-primary">
                              {proj.stack}
                            </p>
                            <p className="mt-2 text-xs leading-relaxed text-ink-variant">
                              {proj.description}
                            </p>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Inline role-specific PDF download CTA */}
                  {!msg.error && msg.resumeRoleRequest && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {generatedByMsg[msg.id] ? (
                        <Button asChild size="sm">
                          <a
                            href={getResumeDownloadUrl(
                              generatedByMsg[msg.id].download_url
                            )}
                            download={generatedByMsg[msg.id].filename}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Download {generatedByMsg[msg.id].target_role} PDF
                          </a>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          disabled={generatingMsgId === msg.id}
                          onClick={() =>
                            void handleChatResumeGenerate(
                              msg.id,
                              msg.resumeRoleRequest!
                            )
                          }
                        >
                          {generatingMsgId === msg.id ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              Building {msg.resumeRoleRequest} PDF...
                            </>
                          ) : (
                            <>
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              Generate {msg.resumeRoleRequest} Resume PDF
                            </>
                          )}
                        </Button>
                      )}
                      {resumeActionError[msg.id] && (
                        <span className="font-mono text-[11px] text-[var(--error)]">
                          {resumeActionError[msg.id]}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Expandable Evidence & Sources */}
                  {!msg.error &&
                    ((msg.evidence && msg.evidence.length > 0) ||
                      (msg.sources && msg.sources.length > 0)) && (
                      <details className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-low)] px-3.5 py-2.5 text-xs text-ink-variant">
                        <summary className="flex cursor-pointer select-none items-center gap-2 font-medium hover:text-ink">
                          <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span>
                            Evidence &amp; sources
                            {msg.sources && msg.sources.length > 0
                              ? ` (${msg.sources.length})`
                              : ""}
                          </span>
                        </summary>
                        <div className="mt-2.5 space-y-2 border-t border-[var(--hairline-soft)] pt-2.5">
                          {msg.evidence && msg.evidence.length > 0 && (
                            <ul className="space-y-1">
                              {msg.evidence.map((point, idx) => (
                                <li key={idx} className="flex gap-2">
                                  <span className="text-[var(--success)]">▸</span>
                                  <span>{point}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                          {msg.sources && msg.sources.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {msg.sources.map((src, idx) => (
                                <Badge key={`${src.source_file}-${idx}`} variant="default">
                                  {src.source_file}
                                  {src.page_number ? ` · p.${src.page_number}` : ""}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </details>
                    )}
                </div>
              )}
            </div>
          ))}

          {isSending &&
            messages.length > 0 &&
            messages[messages.length - 1]?.role === "assistant" &&
            !messages[messages.length - 1]?.content && (
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
                <span>Searching consolidated knowledge base...</span>
              </div>
            )}
        </div>
      </div>

      {/* Retry Bar */}
      {lastError && lastFailedPrompt && !isSending && (
        <div className="shrink-0 border-t border-[var(--hairline-soft)] bg-[var(--surface-low)] px-4 py-2 sm:px-6">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 text-xs text-ink-variant">
            <span className="truncate">Last prompt failed to send</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void sendMessage(lastFailedPrompt)}
            >
              Retry
            </Button>
          </div>
        </div>
      )}

      {/* Pinned Bottom Composer + Quick Follow-up Chips */}
      <div className="shrink-0 border-t border-[var(--hairline-soft)] bg-[var(--surface-lowest)]/90 px-4 pb-4 pt-3 backdrop-blur sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          {composerCard(true)}
          <div className="no-scrollbar mt-2.5 flex items-center gap-2 overflow-x-auto pb-0.5 sm:justify-center">
            {LANDING_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={isSending}
                onClick={() => handleAskPrompt(item.prompt)}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface-container)] px-3 py-1 text-[11px] font-medium text-ink-variant transition-colors hover:border-[var(--primary-border)] hover:text-ink cursor-pointer disabled:opacity-50"
              >
                {item.featured && (
                  <Gauge className="h-3 w-3 text-primary" aria-hidden="true" />
                )}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
