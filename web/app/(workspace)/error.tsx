"use client";

import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ErrorState } from "@/components/common/ErrorState";

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();

  useEffect(() => {
    // Surface the error for debugging; recovery is via reset().
    console.error("Workspace route error:", error);
  }, [error]);

  return (
    <div className="flex h-full w-full items-center justify-center bg-[var(--background)]">
      <ErrorState
        title={t("Something went wrong")}
        message={t(
          "This view ran into an unexpected error. You can try again or reload the page.",
        )}
        retryLabel={t("Try again")}
        onRetry={reset}
      />
    </div>
  );
}
