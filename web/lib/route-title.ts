/**
 * Pure document-title resolution for client routes.
 *
 * Maps a pathname to a page-name i18n key and formats the final
 * `<Page> · DeepTutor` title. Dependency-free (no React/DOM/UI imports) so it
 * can be unit-tested with the node test runner.
 *
 * The route → label pairs mirror `lib/nav-items.ts` (the sidebar nav) plus a
 * few utility routes. Kept inline here intentionally to avoid pulling UI
 * dependencies (lucide icons) into the pure test compile.
 */

export const SITE_NAME = "DeepTutor";

export const TITLE_SEPARATOR = "·";

// route -> page-name i18n key. Order does not matter; resolution uses
// longest-prefix match so nested routes map to their parent.
const ROUTE_TITLES: Record<string, string> = {
  // mirrors PRIMARY_NAV / SECONDARY_NAV in lib/nav-items.ts
  "/chat": "Chat",
  "/agents": "TutorBot",
  "/co-writer": "Co-Writer",
  "/book": "Book",
  "/knowledge": "Knowledge",
  "/space": "Space",
  "/settings": "Settings",
  // utility routes not present in the sidebar nav
  "/notebook": "Notebook",
  "/playground": "Playground",
};

/**
 * Resolve a page-name i18n key for the given pathname via longest-prefix match,
 * so e.g. `/chat/abc123` resolves to "Chat". Returns `null` for the home route
 * (`/`) or any unrecognized path (caller falls back to the site name alone).
 */
export function titleForPathname(pathname: string): string | null {
  if (!pathname || pathname === "/") return null;

  let best: { route: string; label: string } | null = null;
  for (const [route, label] of Object.entries(ROUTE_TITLES)) {
    if (pathname === route || pathname.startsWith(`${route}/`)) {
      if (!best || route.length > best.route.length) {
        best = { route, label };
      }
    }
  }

  return best ? best.label : null;
}

/**
 * Format the final document title. A page name yields `<Page> · DeepTutor`;
 * a null/empty page name yields just the site name.
 */
export function formatDocumentTitle(
  pageName: string | null | undefined,
): string {
  const trimmed = (pageName ?? "").trim();
  return trimmed ? `${trimmed} ${TITLE_SEPARATOR} ${SITE_NAME}` : SITE_NAME;
}
