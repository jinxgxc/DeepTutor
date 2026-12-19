"use client";

import React from "react";

export interface EmptyStateProps {
  /** Optional icon (e.g. a lucide icon element). */
  icon?: React.ReactNode;
  title: string;
  description?: string;
  /** Optional call-to-action (typically a Button). */
  action?: React.ReactNode;
  className?: string;
}

/**
 * Shared empty-state placeholder — icon + title + description + optional action.
 * Replaces ad-hoc "no results" markup scattered across feature areas.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 px-6 py-12 text-center ${className}`}
    >
      {icon ? (
        <div className="text-[var(--muted-foreground)] [&>svg]:h-10 [&>svg]:w-10">
          {icon}
        </div>
      ) : null}
      <div className="space-y-1">
        <p className="text-sm font-semibold text-[var(--foreground)]">{title}</p>
        {description ? (
          <p className="mx-auto max-w-sm text-[13px] text-[var(--muted-foreground)]">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export default EmptyState;
