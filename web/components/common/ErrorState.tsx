"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import Button from "@/components/ui/Button";

export interface ErrorStateProps {
  title: string;
  message?: string;
  /** Primary recovery action label + handler (e.g. "Try again"). */
  retryLabel?: string;
  onRetry?: () => void;
  /** Secondary action (e.g. "Go home"). */
  secondaryLabel?: string;
  onSecondary?: () => void;
  icon?: React.ReactNode;
  /** Icon accent tone. "danger" (default) for crashes, "muted" for 404s. */
  tone?: "danger" | "muted";
  className?: string;
}

/**
 * Shared presentational error / recovery state.
 *
 * Powers the App Router `error.tsx` / `not-found.tsx` files and the
 * `ErrorBoundary` fallback so crash and 404 screens look consistent and
 * theme-aware. The primary action button auto-focuses so keyboard users can
 * retry immediately (per Vercel Geist error guidance).
 */
export function ErrorState({
  title,
  message,
  retryLabel,
  onRetry,
  secondaryLabel,
  onSecondary,
  icon,
  tone = "danger",
  className = "",
}: ErrorStateProps) {
  const retryRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    // Return focus to the primary recovery action when it appears.
    retryRef.current?.focus();
  }, []);

  const toneClass =
    tone === "muted"
      ? "text-[var(--muted-foreground)]"
      : "text-[var(--destructive)]";

  return (
    <div
      role="alert"
      className={`flex h-full min-h-[280px] w-full flex-col items-center justify-center gap-4 px-6 py-12 text-center ${className}`}
    >
      <div className={`${toneClass} [&>svg]:h-10 [&>svg]:w-10`}>
        {icon ?? <AlertTriangle aria-hidden="true" />}
      </div>
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold text-[var(--foreground)]">
          {title}
        </h2>
        {message ? (
          <p className="mx-auto max-w-md text-sm text-[var(--muted-foreground)]">
            {message}
          </p>
        ) : null}
      </div>
      {(onRetry || onSecondary) && (
        <div className="mt-1 flex items-center gap-2">
          {onRetry ? (
            <button
              ref={retryRef}
              type="button"
              onClick={onRetry}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-medium text-[var(--primary-foreground)] shadow-md transition-all hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
            >
              {retryLabel}
            </button>
          ) : null}
          {onSecondary ? (
            <Button variant="secondary" size="md" onClick={onSecondary}>
              {secondaryLabel}
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default ErrorState;
