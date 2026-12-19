"use client";

import React, { useEffect, useRef } from "react";
import { AlertTriangle } from "lucide-react";
import Button from "@/components/ui/Button";

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  /** When true, the confirm button uses the danger variant. */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Themed confirmation dialog (replaces native `window.confirm`).
 *
 * Uses `role="alertdialog"` per WAI-ARIA. The Cancel (safe) button receives
 * initial focus; Enter confirms, Escape cancels. Backdrop click cancels.
 */
export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = React.useId();
  const descId = React.useId();

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => cancelRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [isOpen]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
    } else if (e.key === "Enter" && !destructive) {
      // Convenience Enter-to-confirm only for non-destructive dialogs. For
      // destructive ones the Cancel button holds focus, so Enter activates
      // Cancel natively — pressing Enter must never trigger a delete.
      e.preventDefault();
      onConfirm();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? descId : undefined}
        onKeyDown={handleKeyDown}
        className="w-full max-w-[420px] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xl animate-in zoom-in-95 focus:outline-none"
      >
        <div className="flex items-start gap-3 p-5">
          {destructive ? (
            <span className="mt-0.5 shrink-0 text-[var(--destructive)]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
          ) : null}
          <div className="space-y-1.5">
            <h3
              id={titleId}
              className="text-base font-semibold text-[var(--foreground)]"
            >
              {title}
            </h3>
            {message ? (
              <p
                id={descId}
                className="text-sm text-[var(--muted-foreground)]"
              >
                {message}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] px-5 py-3">
          <Button ref={cancelRef} variant="ghost" size="sm" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            size="sm"
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
