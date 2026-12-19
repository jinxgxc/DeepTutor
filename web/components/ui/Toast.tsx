"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import type { ToastItem, ToastKind } from "@/lib/toast-reducer";

const kindStyles: Record<
  ToastKind,
  { icon: React.ReactNode; accent: string }
> = {
  success: {
    icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
    accent: "text-emerald-500",
  },
  error: {
    icon: <AlertCircle className="h-4 w-4" aria-hidden="true" />,
    accent: "text-[var(--destructive)]",
  },
  info: {
    icon: <Info className="h-4 w-4" aria-hidden="true" />,
    accent: "text-[var(--primary)]",
  },
};

interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  dismissLabel?: string;
}

/**
 * Fixed bottom-right stack of toasts.
 *
 * Accessibility: success/info toasts live in a polite live region; error
 * toasts use `role="alert"` (assertive) so they interrupt. Each toast has a
 * labelled dismiss button.
 */
export function ToastViewport({
  toasts,
  onDismiss,
  dismissLabel = "Dismiss notification",
}: ToastViewportProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const style = kindStyles[toast.kind];
        return (
          <div
            key={toast.id}
            role={toast.kind === "error" ? "alert" : "status"}
            className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 py-3 shadow-lg animate-in fade-in slide-in-from-bottom-2"
          >
            <span className={`mt-0.5 shrink-0 ${style.accent}`}>
              {style.icon}
            </span>
            <p className="flex-1 break-words text-sm leading-snug text-[var(--foreground)]">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label={dismissLabel}
              className="shrink-0 rounded-md p-0.5 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default ToastViewport;
