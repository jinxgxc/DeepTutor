"use client";

import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { FileQuestion } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";

export default function NotFound() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <div className="flex h-screen w-full items-center justify-center bg-[var(--background)]">
      <ErrorState
        icon={<FileQuestion aria-hidden="true" />}
        tone="muted"
        title={t("Page not found")}
        message={t("The page you're looking for doesn't exist or was moved.")}
        retryLabel={t("Go home")}
        onRetry={() => router.push("/")}
      />
    </div>
  );
}
