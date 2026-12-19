"use client";

import { ArrowDown } from "lucide-react";
import { useTranslation } from "react-i18next";

interface JumpToLatestButtonProps {
  visible: boolean;
  onClick: () => void;
}

/**
 * Floating "scroll to latest" affordance for the chat surface. Shown only when
 * the user has scrolled up away from the bottom; clicking returns to the newest
 * message and resumes auto-follow. Positioned by its parent (absolute).
 */
export function JumpToLatestButton({
  visible,
  onClick,
}: JumpToLatestButtonProps) {
  const { t } = useTranslation();

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("Jump to latest")}
      title={t("Jump to latest")}
      className="animate-in fade-in pointer-events-auto absolute bottom-3 left-1/2 z-10 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] shadow-md transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
    >
      <ArrowDown className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export default JumpToLatestButton;
