"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowUp,
  FileText,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, sendChatMessage } from "@/lib/api";
import { SUGGESTED_CHAT_QUESTIONS } from "@/lib/placeholder-data";
import { cn } from "@/lib/utils";
import type { ChatMessageItem, ConversationTurn } from "@/types/portfolio";

interface ChatSectionProps {
  apiOnline: boolean | null;
}

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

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

export function ChatSection({ apiOnline }: ChatSectionProps) {
  const inputId = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);
  const messagesContainerRef = React.useRef<HTMLDivElement>(null);

  const [messages, setMessages] = React.useState<ChatMessageItem[]>([]);
  const [input, setInput] = React.useState("");
  const [isSending, setIsSending] = React.useState(false);
  const [lastError, setLastError] = React.useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = React.useState<string | null>(
    null
  );

  // Scroll only the inner chat transcript container (never jump the full page).
  React.useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isSending]);

  async function submitQuestion(rawQuestion: string) {
    const question = rawQuestion.trim();
    if (!question || isSending) return;

    setLastError(null);
    setLastFailedPrompt(null);
    setInput("");

    // Build conversation history strictly from prior successful turns.
    const conversationHistory: ConversationTurn[] = messages
      .filter((msg) => !msg.error)
      .map((msg) => ({ role: msg.role, content: msg.content }));

    const userMessage: ChatMessageItem = {
      id: createId(),
      role: "user",
      content: question,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsSending(true);

    try {
      const response = await sendChatMessage(question, conversationHistory);
      const assistantMessage: ChatMessageItem = {
        id: createId(),
        role: "assistant",
        content:
          response.reply ||
          "I did not receive a reply from the backend. Please try again.",
        timestamp: new Date().toISOString(),
        evidence: response.evidence,
        sources:
          response.sources && response.sources.length > 0
            ? response.sources
            : response.sources_used?.map((file) => ({ source_file: file })),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage =
        error instanceof ApiError
          ? error.message
          : "Something went wrong while contacting the AI assistant.";
      setLastError(errorMessage);
      setLastFailedPrompt(question);
      setMessages((prev) => [
        ...prev,
        {
          id: createId(),
          role: "assistant",
          content: errorMessage,
          timestamp: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitQuestion(input);
  }

  // IME-safe Enter-to-submit: avoids prematurely sending text during CJK/IME composition.
  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (event.nativeEvent.isComposing || event.keyCode === 229) {
        return;
      }
      formRef.current?.requestSubmit();
    }
  }

  function handleReset() {
    setMessages([]);
    setLastError(null);
    setLastFailedPrompt(null);
    setInput("");
  }

  return (
    <section
      id="chat"
      aria-labelledby="chat-heading"
      className="border-t border-border bg-neutral-50/60"
    >
      <div className="mx-auto max-w-5xl px-6 py-20 sm:py-24">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-neutral-400">04</p>
            <h2
              id="chat-heading"
              className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
            >
              Ask AI About Rahul&apos;s Experience
            </h2>
            <p className="mt-2 text-sm leading-6 text-neutral-600">
              One unified assistant backed by Rahul&apos;s single consolidated
              knowledge base. Answers are grounded strictly in verified resume
              evidence with source references when available.
            </p>
          </div>

          {messages.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="self-start sm:self-auto"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              New chat
            </Button>
          )}
        </div>

        {/* Main Chat Surface */}
        <div className="mt-8 overflow-hidden rounded-xl border border-border bg-background">
          {/* Transcript Header */}
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-700">
              <Sparkles className="h-3.5 w-3.5 text-foreground" aria-hidden="true" />
              <span>Resume Assistant</span>
            </div>
            <span className="font-mono text-[11px] text-neutral-500">
              {apiOnline === false
                ? "Backend unreachable"
                : "Consolidated Knowledge Base"}
            </span>
          </div>

          {/* Messages List */}
          <div
            ref={messagesContainerRef}
            aria-live="polite"
            aria-label="Conversation history"
            className="h-[420px] overflow-y-auto px-5 py-6 sm:px-6"
          >
            {messages.length === 0 ? (
              <div className="flex h-full flex-col justify-center">
                <p className="text-sm font-medium text-foreground">
                  Ask a technical or career question
                </p>
                <p className="mt-1 max-w-md text-sm text-neutral-500">
                  Ask about specific architecture patterns, cloud services,
                  frontend frameworks, or measurable impact. If something is not
                  documented in the resume, the assistant will say so.
                </p>

                <div className="mt-6">
                  <p className="mb-2.5 font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                    Suggested questions
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {SUGGESTED_CHAT_QUESTIONS.map((question) => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => void submitQuestion(question)}
                        disabled={isSending}
                        className="rounded-lg border border-border bg-neutral-50/70 px-3.5 py-2.5 text-left text-sm text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-100 hover:text-foreground cursor-pointer disabled:opacity-50"
                      >
                        {question}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex flex-col",
                      msg.role === "user" ? "items-end" : "items-start"
                    )}
                  >
                    <div className="mb-1.5 flex items-center gap-2 text-[11px] text-neutral-400">
                      <span className="font-medium text-neutral-600">
                        {msg.role === "user" ? "You" : "AI Assistant"}
                      </span>
                      <time dateTime={msg.timestamp} className="font-mono">
                        {formatTime(msg.timestamp)}
                      </time>
                    </div>

                    <div
                      className={cn(
                        "max-w-[90%] rounded-lg px-4 py-3 text-sm leading-6 sm:max-w-[82%]",
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : msg.error
                            ? "border border-red-200 bg-red-50 text-red-900"
                            : "border border-border bg-neutral-50 text-foreground"
                      )}
                    >
                      {msg.error && (
                        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-red-800">
                          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Unable to complete request</span>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>

                    {/* Evidence & Source References returned by backend */}
                    {msg.role === "assistant" &&
                      !msg.error &&
                      ((msg.evidence && msg.evidence.length > 0) ||
                        (msg.sources && msg.sources.length > 0)) && (
                        <details className="mt-2 max-w-[90%] rounded-md border border-border bg-background px-3.5 py-2 text-xs text-neutral-600 sm:max-w-[82%]">
                          <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-neutral-700 select-none">
                            <FileText className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                            <span>
                              Evidence &amp; Sources
                              {msg.sources && msg.sources.length > 0
                                ? ` (${msg.sources.length})`
                                : ""}
                            </span>
                          </summary>

                          <div className="mt-2.5 space-y-2.5 border-t border-border pt-2.5">
                            {msg.evidence && msg.evidence.length > 0 && (
                              <div>
                                <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                                  Evidence
                                </p>
                                <ul className="space-y-1.5 text-neutral-700">
                                  {msg.evidence.map((point, idx) => (
                                    <li key={idx} className="flex gap-2">
                                      <span
                                        className="mt-2 h-1 w-1 shrink-0 rounded-full bg-neutral-400"
                                        aria-hidden="true"
                                      />
                                      <span>{point}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {msg.sources && msg.sources.length > 0 && (
                              <div>
                                <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                                  Source references
                                </p>
                                <ul className="space-y-1.5">
                                  {msg.sources.map((src, idx) => (
                                    <li
                                      key={`${src.source_file}-${src.page_number ?? idx}`}
                                      className="rounded border border-neutral-100 bg-neutral-50 px-2.5 py-1.5"
                                    >
                                      <div className="flex flex-wrap items-center gap-2">
                                        <Badge variant="outline" className="font-mono text-[10px]">
                                          {src.source_file}
                                          {src.page_number ? ` · p.${src.page_number}` : ""}
                                        </Badge>
                                        {src.claim_path && (
                                          <span className="font-mono text-[10px] text-neutral-400">
                                            {src.claim_path}
                                          </span>
                                        )}
                                      </div>
                                      {src.excerpt && (
                                        <p className="mt-1 italic text-neutral-600">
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
                ))}

                {isSending && (
                  <div className="flex items-center gap-2 text-sm text-neutral-500">
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Checking consolidated knowledge base...</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Retry bar if last request failed */}
          {lastError && lastFailedPrompt && !isSending && (
            <div className="flex items-center justify-between gap-4 border-t border-border bg-neutral-50 px-5 py-2.5 text-xs text-neutral-600">
              <span className="truncate">Last question failed to send.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void submitQuestion(lastFailedPrompt)}
              >
                Retry
              </Button>
            </div>
          )}

          {/* Composer */}
          <form
            ref={formRef}
            onSubmit={handleFormSubmit}
            className="border-t border-border bg-background p-4 sm:p-5"
          >
            <label htmlFor={inputId} className="sr-only">
              Ask a question about Rahul Khanchandani&apos;s experience
            </label>
            <div className="flex items-end gap-3">
              <Textarea
                id={inputId}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about Rahul's architecture work, cloud services, frontend stack, or projects..."
                rows={2}
                disabled={isSending}
                className="min-h-[52px] resize-none"
              />
              <Button
                type="submit"
                size="icon"
                disabled={isSending || !input.trim()}
                aria-label="Send message"
                className="h-[52px] w-[52px] shrink-0"
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
              <span>Press Enter to send, Shift+Enter for a new line.</span>
              {messages.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_CHAT_QUESTIONS.slice(0, 2).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void submitQuestion(q)}
                      disabled={isSending}
                      className="rounded border border-border px-2 py-0.5 text-neutral-500 transition-colors hover:text-foreground cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
