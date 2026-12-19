"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export type SpinnerSize = "sm" | "md" | "lg";

const sizeClasses: Record<SpinnerSize, string> = {
  sm: "w-4 h-4",
  md: "w-5 h-5",
  lg: "w-6 h-6",
};

export interface SpinnerProps {
  size?: SpinnerSize;
  className?: string;
  /** Accessible label announced to screen readers. */
  label?: string;
}

/**
 * Themed loading spinner.
 *
 * Replaces the repeated `<Loader2 className="animate-spin" />` pattern with a
 * single accessible primitive. Wrapped in a `role="status"` element with a
 * visually-hidden label so screen readers announce the loading state.
 */
export function Spinner({
  size = "md",
  className = "",
  label = "Loading",
}: SpinnerProps) {
  return (
    <span role="status" className="inline-flex items-center justify-center">
      <Loader2
        aria-hidden="true"
        className={`animate-spin text-[var(--muted-foreground)] ${sizeClasses[size]} ${className}`}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export interface LoadingStateProps {
  message?: string;
  size?: SpinnerSize;
  className?: string;
}

/**
 * Centered spinner with an optional message — for full-panel / section
 * loading placeholders.
 */
export function LoadingState({
  message,
  size = "md",
  className = "",
}: LoadingStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 py-8 text-[var(--muted-foreground)] ${className}`}
    >
      <Spinner size={size} label={message || "Loading"} />
      {message ? <p className="text-sm">{message}</p> : null}
    </div>
  );
}

export default Spinner;
