"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowUp,
  Download,
  FileText,
  Loader2,
  Mic,
  RotateCcw,
  Square,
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
import { SUGGESTED_CHAT_QUESTIONS } from "@/lib/placeholder-data";
import { cn } from "@/lib/utils";
import type { GenerateResumeResponse } from "@/types/portfolio";

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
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

  const voice = useVoiceInput({
    onTranscript: setInput,
    getInitialText: () => inputRef.current,
  });

  const [generatedByMsg, setGeneratedByMsg] = React.useState<
    Record<string, GenerateResumeResponse>
  >({});
  const [generatingMsgId, setGeneratingMsgId] = React.useState<string | null>(
    null
  );
  const [resumeActionError, setResumeActionError] = React.useState<
    Record<string, string>
  >({});

  async function handleChatResumeGenerate(msgId: string, role: string) {
    setGeneratingMsgId(msgId);
    setResumeActionError((prev) => ({ ...prev, [msgId]: "" }));
    try {
      const res = await generateTailoredResume({ target_role: role });
      setGeneratedByMsg((prev) => ({ ...prev, [msgId]: res }));
    } catch (err) {
      setResumeActionError((prev) => ({
        ...prev,
        [msgId]:
          err instanceof ApiError
            ? err.message
            : "Could not generate resume PDF.",
      }));
    } finally {
      setGeneratingMsgId(null);
    }
  }

  // Auto-resize textarea up to 160px for a natural ChatGPT composer feel.
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  // Keep newest message visible inside the chat scroll region only.
  React.useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, isSending]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (voice.isListening) {
      voice.stop();
    }
    voice.clearError();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput("");
    await sendMessage(trimmed);
  }

  function handleResetChat() {
    if (voice.isListening) {
      voice.stop();
    }
    voice.clearError();
    setInput("");
    resetChat();
  }

  // IME-safe Enter-to-submit (prevents prematurely submitting CJK/IME conversions).
  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (event.nativeEvent.isComposing || event.keyCode === 229) {
        return;
      }
      formRef.current?.requestSubmit();
    }
  }

  const isEmpty = messages.length === 0;

  const composerForm = (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="w-full"
    >
      <label htmlFor={inputId} className="sr-only">
        Ask a question about Rahul Khanchandani&apos;s experience
      </label>
      <div
        className={cn(
          "flex items-end gap-2 rounded-[8px] border bg-[#0d1117] p-2 transition-colors",
          voice.isListening
            ? "border-[#f85149]/70"
            : "border-[#21262d] focus-within:border-[#58a6ff]/60"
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
          rows={1}
          disabled={isSending}
          placeholder={
            voice.isListening
              ? "Listening... speak your question now"
              : "Ask about Rahul's architecture, AWS SQS, React/Next.js, or projects..."
          }
          className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 font-mono text-sm leading-6 text-[#e6edf3] placeholder:text-[#484f58] focus:outline-none disabled:opacity-50"
        />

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
            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40",
            voice.isListening
              ? "border-[#f85149]/60 bg-[#f85149]/15 text-[#f85149] hover:bg-[#f85149]/25"
              : "border-[#21262d] bg-[#161b22] text-[#8b949e] hover:border-[#58a6ff]/50 hover:text-[#58a6ff]"
          )}
        >
          {voice.isListening ? (
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          ) : (
            <Mic className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <Button
          type="submit"
          size="icon"
          disabled={isSending || !input.trim()}
          aria-label="Send message"
          className="h-9 w-9 shrink-0 rounded-[6px]"
        >
          {isSending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
      </div>

      {voice.error && (
        <p
          role="alert"
          className="mt-2 flex items-center justify-between gap-2 rounded-[4px] border border-[#f85149]/30 bg-[#f85149]/10 px-2.5 py-1.5 font-mono text-[11px] text-[#ffa198]"
        >
          <span>{voice.error}</span>
          <button
            type="button"
            onClick={voice.clearError}
            className="shrink-0 text-[10px] underline hover:text-[#e6edf3] cursor-pointer"
          >
            dismiss
          </button>
        </p>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2 px-1 font-mono text-[10px] text-[#484f58]">
        {voice.isListening ? (
          <span
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-2 text-[#f85149]"
          >
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#f85149] animate-pulse"
              aria-hidden="true"
            />
            listening · {formatElapsed(voice.elapsedSeconds)} · click stop or press enter to send
          </span>
        ) : (
          <span>enter to send · shift+enter for newline</span>
        )}
        <span className="hidden sm:inline">
          {apiOnline === false
            ? "backend unreachable"
            : "grounded in consolidated kb"}
        </span>
      </div>
    </form>
  );

  if (isEmpty) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-3xl">
          <div className="mb-8 text-center">
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.16em] text-[#58a6ff]/90">
              {"// ai resume assistant"}
            </p>
            <h1 className="font-display text-[clamp(26px,5vw,46px)] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#e6edf3]">
              Rahul <span className="text-[#58a6ff]">Khanchandani</span>
            </h1>
            <p className="mt-3 font-mono text-xs text-[#8b949e] sm:text-sm">
              <span className="text-[#3fb950]">$</span>{" "}
              ask anything about his engineering experience{" "}
              <span className="terminal-cursor" aria-hidden="true" />
            </p>
          </div>

          {composerForm}

          {/* 2x2 Suggested Question Chips */}
          <div className="mt-6">
            <p className="mb-2.5 px-1 font-mono text-[10px] uppercase tracking-[0.15em] text-[#484f58]">
              {"// try asking"}
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SUGGESTED_CHAT_QUESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  disabled={isSending}
                  onClick={() => void sendMessage(question)}
                  className="group flex items-start gap-2.5 rounded-[8px] border border-[#21262d] bg-[#0d1117] px-3.5 py-3 text-left font-mono text-xs leading-5 text-[#8b949e] transition-colors hover:border-[#58a6ff]/50 hover:bg-[#161b22] hover:text-[#e6edf3] cursor-pointer disabled:opacity-50"
                >
                  <span
                    className="mt-0.5 text-[#58a6ff] transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  >
                    ▸
                  </span>
                  <span>{question}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col">
      {/* Subtle Desktop Thread Header */}
      <div className="hidden h-12 shrink-0 items-center justify-between border-b border-[#21262d] bg-[#080c10]/80 px-6 backdrop-blur lg:flex">
        <div className="flex items-center gap-2 font-mono text-xs text-[#8b949e]">
          <span className="text-[#3fb950]">$</span>
          <span>consolidated resume chat</span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleResetChat}
          className="font-mono text-xs font-normal"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          clear
        </Button>
      </div>

      {/* Scrollable Message Transcript */}
      <div
        ref={scrollRef}
        aria-live="polite"
        aria-label="Conversation history"
        className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex w-full gap-3.5",
                msg.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              {msg.role === "assistant" && (
                <div
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#21262d] bg-[#0d1117] font-display text-xs font-extrabold text-[#e6edf3]"
                  aria-hidden="true"
                >
                  r<span className="text-[#58a6ff]">.</span>
                </div>
              )}

              <div
                className={cn(
                  "min-w-0",
                  msg.role === "user" ? "max-w-[85%] sm:max-w-[75%]" : "flex-1"
                )}
              >
                <div
                  className={cn(
                    "mb-1 flex items-center gap-2 font-mono text-[10px] text-[#484f58]",
                    msg.role === "user" && "justify-end"
                  )}
                >
                  <span className="text-[#8b949e]">
                    {msg.role === "user" ? "you" : "rk assistant"}
                  </span>
                  <time dateTime={msg.timestamp}>{formatTime(msg.timestamp)}</time>
                </div>

                <div
                  className={cn(
                    "font-mono text-[13px] leading-7 sm:text-sm",
                    msg.role === "user"
                      ? "rounded-[8px] border border-[#21262d] bg-[#161b22] px-4 py-2.5 text-[#e6edf3]"
                      : msg.error
                        ? "rounded-[8px] border border-[#f85149]/35 bg-[#f85149]/10 px-4 py-3 text-[#ffa198]"
                        : "text-[#e6edf3]"
                  )}
                >
                  {msg.error && (
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#f85149]">
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>request failed</span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                </div>

                {/* Inline role-specific PDF download action when visitor asks for a role resume */}
                {msg.role === "assistant" &&
                  !msg.error &&
                  msg.resumeRoleRequest && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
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
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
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
                        <span className="font-mono text-[11px] text-[#ffa198]">
                          {resumeActionError[msg.id]}
                        </span>
                      )}
                    </div>
                  )}

                {/* Expandable Evidence & Source References */}
                {msg.role === "assistant" &&
                  !msg.error &&
                  ((msg.evidence && msg.evidence.length > 0) ||
                    (msg.sources && msg.sources.length > 0)) && (
                    <details className="mt-3 rounded-[6px] border border-[#21262d] bg-[#0d1117] px-3.5 py-2 font-mono text-[11px] text-[#8b949e]">
                      <summary className="flex cursor-pointer items-center gap-2 text-[#8b949e] hover:text-[#e6edf3] select-none">
                        <FileText
                          className="h-3.5 w-3.5 text-[#58a6ff]"
                          aria-hidden="true"
                        />
                        <span>
                          evidence &amp; sources
                          {msg.sources && msg.sources.length > 0
                            ? ` (${msg.sources.length})`
                            : ""}
                        </span>
                      </summary>

                      <div className="mt-2.5 space-y-2.5 border-t border-[#21262d] pt-2.5">
                        {msg.evidence && msg.evidence.length > 0 && (
                          <div>
                            <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-[#484f58]">
                              {"// evidence"}
                            </p>
                            <ul className="space-y-1 text-[#e6edf3]/90">
                              {msg.evidence.map((point, idx) => (
                                <li key={idx} className="flex gap-2">
                                  <span className="text-[#3fb950]">▸</span>
                                  <span>{point}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {msg.sources && msg.sources.length > 0 && (
                          <div>
                            <p className="mb-1.5 text-[10px] uppercase tracking-[0.12em] text-[#484f58]">
                              {"// source_refs"}
                            </p>
                            <ul className="space-y-1.5">
                              {msg.sources.map((src, idx) => (
                                <li
                                  key={`${src.source_file}-${src.page_number ?? idx}`}
                                  className="rounded-[4px] border border-[#21262d] bg-[#080c10] px-2.5 py-1.5"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Badge variant="default" className="text-[10px]">
                                      {src.source_file}
                                      {src.page_number ? ` · p.${src.page_number}` : ""}
                                    </Badge>
                                  </div>
                                  {src.excerpt && (
                                    <p className="mt-1 italic text-[#8b949e]">
                                      &ldquo;{src.excerpt}&rdquo;
                                    </p>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </details>
                  )}
              </div>
            </div>
          ))}

          {isSending && (
            <div className="flex items-center gap-3.5">
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#21262d] bg-[#0d1117] font-display text-xs font-extrabold text-[#e6edf3]"
                aria-hidden="true"
              >
                r<span className="text-[#58a6ff]">.</span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-[#8b949e]">
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-[#58a6ff]"
                  aria-hidden="true"
                />
                <span>querying consolidated knowledge base...</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Retry Bar */}
      {lastError && lastFailedPrompt && !isSending && (
        <div className="border-t border-[#21262d] bg-[#0d1117] px-4 py-2 sm:px-6">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 font-mono text-xs text-[#8b949e]">
            <span className="truncate">last prompt failed to send</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void sendMessage(lastFailedPrompt)}
            >
              retry
            </Button>
          </div>
        </div>
      )}

      {/* Pinned Bottom Composer */}
      <div className="shrink-0 border-t border-[#21262d] bg-[#080c10]/95 px-4 pb-4 pt-3 backdrop-blur sm:px-6">
        <div className="mx-auto w-full max-w-3xl">{composerForm}</div>
      </div>
    </div>
  );
}
