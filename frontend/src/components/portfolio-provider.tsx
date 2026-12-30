"use client";

import * as React from "react";

import {
  ApiError,
  checkHealth,
  fetchResume,
  sendChatMessage,
  streamChatMessage,
} from "@/lib/api";
import { PLACEHOLDER_PORTFOLIO } from "@/lib/placeholder-data";
import type {
  ChatMessageItem,
  ConversationTurn,
  PortfolioData,
} from "@/types/portfolio";

interface PortfolioContextValue {
  apiOnline: boolean | null;
  portfolio: PortfolioData;
  isLoadingResume: boolean;
  messages: ChatMessageItem[];
  isSending: boolean;
  lastError: string | null;
  lastFailedPrompt: string | null;
  sendMessage: (rawQuestion: string) => Promise<void>;
  resetChat: () => void;
}

const PortfolioContext = React.createContext<PortfolioContextValue | null>(null);

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Shared client state for backend status, consolidated resume data, and
 * persistent AI chat history across sidebar navigation routes.
 */
export function PortfolioProvider({ children }: { children: React.ReactNode }) {
  const [apiOnline, setApiOnline] = React.useState<boolean | null>(null);
  const [portfolio, setPortfolio] = React.useState<PortfolioData>(
    PLACEHOLDER_PORTFOLIO
  );
  const [isLoadingResume, setIsLoadingResume] = React.useState(true);

  const [messages, setMessages] = React.useState<ChatMessageItem[]>([]);
  const [isSending, setIsSending] = React.useState(false);
  const [lastError, setLastError] = React.useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = React.useState<string | null>(
    null
  );

  React.useEffect(() => {
    let active = true;

    async function loadBackendState() {
      const [healthResult, resumeResult] = await Promise.allSettled([
        checkHealth(),
        fetchResume(),
      ]);

      if (!active) return;
      setApiOnline(healthResult.status === "fulfilled");
      setPortfolio(
        resumeResult.status === "fulfilled"
          ? resumeResult.value
          : PLACEHOLDER_PORTFOLIO
      );
      setIsLoadingResume(false);
    }

    void loadBackendState();
    return () => {
      active = false;
    };
  }, []);

  const sendMessage = React.useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || isSending) return;

      setLastError(null);
      setLastFailedPrompt(null);

      const conversationHistory: ConversationTurn[] = messages
        .filter((msg) => !msg.error)
        .map((msg) => ({ role: msg.role, content: msg.content }));

      setMessages((prev) => [
        ...prev,
        {
          id: createId(),
          role: "user",
          content: question,
          timestamp: new Date().toISOString(),
        },
      ]);
      setIsSending(true);

      const assistantId = createId();
      const assistantTimestamp = new Date().toISOString();
      let receivedAnyToken = false;

      // Insert an empty streaming placeholder bubble immediately so the UI
      // updates in place as each token arrives from the SSE stream.
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: "assistant",
          content: "",
          timestamp: assistantTimestamp,
          isStreaming: true,
        },
      ]);

      try {
        await streamChatMessage(question, conversationHistory, {
          onToken: (chunk) => {
            receivedAnyToken = true;
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantId
                  ? { ...msg, content: msg.content + chunk }
                  : msg
              )
            );
          },
          onDone: (meta) => {
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantId
                  ? {
                      ...msg,
                      isStreaming: false,
                      resumeRoleRequest: meta.resume_role_request ?? null,
                      sources: meta.sources_used?.map((file) => ({
                        source_file: file,
                      })),
                    }
                  : msg
              )
            );
          },
        });
      } catch (error) {
        // If `/api/v1/chat/stream` isn't available (404) before any token arrived,
        // fall back transparently to non-streaming `/api/v1/chat/message`.
        if (error instanceof ApiError && error.status === 404 && !receivedAnyToken) {
          try {
            const response = await sendChatMessage(question, conversationHistory);
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantId
                  ? {
                      ...msg,
                      content:
                        response.reply ||
                        "I did not receive a reply from the backend. Please try again.",
                      evidence: response.evidence,
                      resumeRoleRequest: response.resume_role_request ?? null,
                      sources:
                        response.sources && response.sources.length > 0
                          ? response.sources
                          : response.sources_used?.map((file) => ({
                              source_file: file,
                            })),
                      isStreaming: false,
                    }
                  : msg
              )
            );
            return;
          } catch (fallbackError) {
            const fallbackMsg =
              fallbackError instanceof ApiError
                ? fallbackError.message
                : "Something went wrong while contacting the AI assistant.";
            setLastError(fallbackMsg);
            setLastFailedPrompt(question);
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantId
                  ? { ...msg, content: fallbackMsg, isStreaming: false, error: true }
                  : msg
              )
            );
            return;
          }
        }

        const errorMessage =
          error instanceof ApiError
            ? error.message
            : "Something went wrong while contacting the AI assistant.";
        setLastError(errorMessage);
        setLastFailedPrompt(question);
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantId
              ? {
                  ...msg,
                  content: receivedAnyToken
                    ? `${msg.content}\n\n[Stream interrupted: ${errorMessage}]`
                    : errorMessage,
                  isStreaming: false,
                  error: !receivedAnyToken,
                }
              : msg
          )
        );
      } finally {
        setIsSending(false);
      }
    },
    [isSending, messages]
  );

  const resetChat = React.useCallback(() => {
    setMessages([]);
    setLastError(null);
    setLastFailedPrompt(null);
  }, []);

  const value = React.useMemo(
    () => ({
      apiOnline,
      portfolio,
      isLoadingResume,
      messages,
      isSending,
      lastError,
      lastFailedPrompt,
      sendMessage,
      resetChat,
    }),
    [
      apiOnline,
      portfolio,
      isLoadingResume,
      messages,
      isSending,
      lastError,
      lastFailedPrompt,
      sendMessage,
      resetChat,
    ]
  );

  return (
    <PortfolioContext.Provider value={value}>
      {children}
    </PortfolioContext.Provider>
  );
}

export function usePortfolio(): PortfolioContextValue {
  const ctx = React.useContext(PortfolioContext);
  if (!ctx) {
    throw new Error("usePortfolio must be used inside <PortfolioProvider>");
  }
  return ctx;
}
