"use client";

import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import { formatDocumentTitle, titleForPathname } from "@/lib/route-title";

/**
 * Drives the document title from the current route so each browser tab shows a
 * distinct `<Page> · DeepTutor` title. Mounted once per route group.
 *
 * Renders a `<title>` element (hoisted to <head> by React 19). The root layout
 * intentionally does NOT set `metadata.title`, so this is the single source of
 * the document title and there is no competing metadata title to revert it.
 */
export function RouteTitle() {
  const pathname = usePathname();
  const { t } = useTranslation();

  const key = titleForPathname(pathname || "/");
  const pageName = key ? t(key) : null;
  const title = formatDocumentTitle(pageName);

  return <title>{title}</title>;
}

export default RouteTitle;
