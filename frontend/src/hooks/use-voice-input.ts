"use client";

import * as React from "react";

/* Minimal TypeScript interfaces for the browser Web Speech API (no extra deps). */
interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const NOOP_SUBSCRIBE = () => () => {};

function formatError(code: string): string | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission denied. Allow mic access in your browser settings.";
    case "no-speech":
      return "No speech detected. Try speaking again closer to your microphone.";
    case "audio-capture":
      return "No microphone found. Check your audio input device.";
    case "network":
      return "Speech recognition network error. Try again or type your message.";
    case "aborted":
      return null;
    default:
      return "Voice input stopped unexpectedly. Try again or type your message.";
  }
}

interface UseVoiceInputOptions {
  /** Called with the combined base + live dictated transcript as the user speaks. */
  onTranscript: (text: string) => void;
  /** Returns the current composer text right before dictation starts. */
  getInitialText: () => string;
  lang?: string;
}

export function useVoiceInput({
  onTranscript,
  getInitialText,
  lang = "en-US",
}: UseVoiceInputOptions) {
  // SSR-safe capability check with zero hydration mismatch and zero setState-in-effect.
  const isSupported = React.useSyncExternalStore(
    NOOP_SUBSCRIBE,
    () => getSpeechRecognitionCtor() !== null,
    () => false
  );

  const [isListening, setIsListening] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);

  const recognitionRef = React.useRef<SpeechRecognitionInstance | null>(null);
  const baseTextRef = React.useRef("");
  const finalBufferRef = React.useRef("");
  const onTranscriptRef = React.useRef(onTranscript);
  const getInitialTextRef = React.useRef(getInitialText);

  React.useEffect(() => {
    onTranscriptRef.current = onTranscript;
    getInitialTextRef.current = getInitialText;
  }, [onTranscript, getInitialText]);

  // Live elapsed recording timer while listening.
  React.useEffect(() => {
    if (!isListening) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isListening]);

  // Stop recognition cleanly if the component unmounts mid-recording.
  React.useEffect(() => {
    return () => {
      const rec = recognitionRef.current;
      if (rec) {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        try {
          rec.abort();
        } catch {
          // Ignore teardown errors if already stopped.
        }
      }
    };
  }, []);

  const stop = React.useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;
    try {
      rec.stop();
    } catch {
      setIsListening(false);
    }
  }, []);

  const start = React.useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError("Voice input is not supported in this browser. Try Chrome, Edge, or Safari.");
      return;
    }

    setError(null);
    setElapsedSeconds(0);
    baseTextRef.current = getInitialTextRef.current().trim();
    finalBufferRef.current = "";

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let interim = "";
      let finals = finalBufferRef.current;

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? "";
        if (result.isFinal) {
          finals = `${finals} ${transcript}`.trim();
        } else {
          interim = `${interim} ${transcript}`.trim();
        }
      }

      finalBufferRef.current = finals;
      const combined = [baseTextRef.current, finals, interim]
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      onTranscriptRef.current(combined);
    };

    recognition.onerror = (event) => {
      const message = formatError(event.error);
      if (message) {
        setError(message);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setError("Could not start microphone recording. Please try again.");
    }
  }, [lang]);

  const toggle = React.useCallback(() => {
    if (isListening) {
      stop();
    } else {
      start();
    }
  }, [isListening, start, stop]);

  const clearError = React.useCallback(() => setError(null), []);

  return {
    isSupported,
    isListening,
    elapsedSeconds,
    error,
    toggle,
    stop,
    clearError,
  };
}
