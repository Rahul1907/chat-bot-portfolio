"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";

const STORAGE_KEY = "rahul-theme";
const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      const next = event.newValue === "light" ? "light" : "dark";
      applyDomTheme(next);
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getClientSnapshot(): "dark" | "light" {
  return document.documentElement.classList.contains("light") ? "light" : "dark";
}

function getServerSnapshot(): "dark" | "light" {
  return "dark";
}

function applyDomTheme(theme: "dark" | "light") {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(theme);
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute("content", theme);
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const theme = React.useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  function toggle() {
    const next: "dark" | "light" = theme === "dark" ? "light" : "dark";
    applyDomTheme(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage blocked — keep DOM class updated.
    }
    listeners.forEach((cb) => cb());
  }

  const label = theme === "light" ? "Dark" : "Light";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${label.toLowerCase()} mode`}
      title={`Switch to ${label.toLowerCase()} mode`}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface-container)] text-xs font-medium text-ink transition-colors duration-150 hover:bg-[var(--surface-high)] cursor-pointer",
        compact ? "h-8 w-8" : "h-8 px-3"
      )}
    >
      {theme === "light" ? (
        <Moon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
      ) : (
        <Sun className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
      )}
      {!compact && <span className="hidden sm:inline">{label}</span>}
    </button>
  );
}
