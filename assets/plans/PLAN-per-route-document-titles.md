# DeepTutor Web UX Plan — Per-Route Document Titles

**Status:** Ready to execute (awaiting permission)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Branch target:** new `feature/web-route-titles`

---

## 1. Background & Investigation Summary

Every browser tab in DeepTutor shows the **same** title ("DeepTutor"),
regardless of which feature the user is on. Tabs, history entries, and bookmarks
are therefore indistinguishable — a real, broadly-felt navigation/UX gap and a
WCAG 2.4.2 ("Page Titled") accessibility concern.

### Confirmed gaps (evidence-based)

| # | Gap | Evidence |
|---|-----|----------|
| G1 | **Only the root layout sets a static title** (`metadata.title = "DeepTutor"`). No route overrides it. | `app/layout.tsx:23`. |
| G2 | **17 of 18 `page.tsx` routes set no document title.** Only `co-writer/[docId]` touches `document.title` (and only to *read* it for a header, not set the tab). | grep: `document.title` in 1 page; `find app -name page.tsx` → 18. |
| G3 | **Routes are a mix of client/server components**, so the App Router server-only `metadata`/`generateMetadata` export can't cover the many `"use client"` pages uniformly. A client, layout-level mechanism is needed. | `head -1` scan: 8 client pages in `(workspace)`, mixed in `(utility)`. |

### Why this matters
Descriptive, distinct titles let users find the right tab among many, make
browser history/bookmarks meaningful, and satisfy WCAG 2.4.2. It's a tiny,
low-risk change with outsized everyday value for a multi-surface app.

### Best practice (from research)
- Descriptive, not generic ("Knowledge · DeepTutor", not "DeepTutor"/"Page").
- Page name **front-loaded**, then the site name, with a separator
  (e.g. `"<Page> · DeepTutor"`). Keep concise.
- Single source per page; update on client navigation.

### Assets to build on
- `lib/nav-items.ts` already centralizes route → label (i18n key) for
  `PRIMARY_NAV` + `SECONDARY_NAV` — reuse it so titles match the sidebar.
- `react-i18next` `t()` for translated page names; parity enforced by
  `npm run i18n:parity`.
- `next/navigation` `usePathname()` to react to client navigation.
- The co-writer page can keep/override with the document name (additive).

---

## 2. Approach

A **client, layout-level** mechanism (works for both server and client pages):

1. A pure `titleForPath(pathname): { key, dynamic? }` resolver
   (`lib/route-title.ts`) mapping a pathname to a page-name i18n key, reusing
   the nav-items routes plus a small set of utility routes
   (`/notebook`, `/playground`, `/`). Unit-testable, no React/DOM.
2. A `useDocumentTitle(title)` hook (`hooks/useDocumentTitle.ts`) that sets
   `document.title` to `"<title> · DeepTutor"` (or just "DeepTutor" for home),
   reactively.
3. A tiny `RouteTitle` client component that reads `usePathname()`, resolves the
   key, translates it, and calls `useDocumentTitle`. Mounted once in
   `(workspace)/layout.tsx` and `(utility)/layout.tsx`.

This keeps pages untouched (except the optional co-writer doc-name override) and
title logic in one place, consistent with the sidebar labels.

---

## 3. Feature Set (this plan)

### Feature A — Pure `titleForPath` resolver + `useDocumentTitle` hook
Foundation: a unit-tested pathname→title-key resolver and a reactive title hook.

### Feature B — `RouteTitle` mounted in both group layouts
Drives the document title from the current route, translated, with the
`"<Page> · DeepTutor"` format.

### Feature C — Optional dynamic override for the co-writer doc
Where a meaningful entity name exists (the open co-writer document), set the
title to the doc name via `useDocumentTitle` (additive; demonstrates the hook).

---

## 4. Detailed step-by-step plan (small, verifiable steps)

### Phase 0 — Setup
- 0.1 Create branch `feature/web-route-titles`.
- 0.2 Baselines: `tsc --noEmit`, `npm run test:node`, `npm run i18n:parity`,
  `npm run lint`.
- **Gate:** baselines recorded.

### Phase 1 — Feature A: resolver + hook (pure + unit-tested)
- 1.1 `lib/route-title.ts`:
  - `SITE_NAME = "DeepTutor"`.
  - `titleForPathname(pathname): string | null` → returns the page-name i18n
    **key** for the best prefix match (reusing `PRIMARY_NAV`/`SECONDARY_NAV`
    routes + `{ "/notebook": "Notebook", "/playground": "Playground" }`), or
    `null` for `/` (home → site name only). Longest-prefix match so
    `/chat/abc` resolves to "Chat".
  - `formatDocumentTitle(pageName: string | null): string` → `pageName ?
    `${pageName} · ${SITE_NAME}` : SITE_NAME`.
- 1.2 `hooks/useDocumentTitle.ts`: `useDocumentTitle(title: string)` sets
  `document.title = title` in a `useEffect` keyed on `title` (guarded for SSR).
- **Gate:** `tsc` clean; node unit tests for `titleForPathname` (prefix matches,
  nested route, unknown route, home) and `formatDocumentTitle`.

### Phase 2 — Feature B: RouteTitle + mount
- 2.1 `components/common/RouteTitle.tsx` (`"use client"`): reads
  `usePathname()`, resolves key via `titleForPathname`, translates with `t()`
  (key is the English label which is also the i18n key), and calls
  `useDocumentTitle(formatDocumentTitle(translatedOrNull))`. Renders `null`.
- 2.2 Mount `<RouteTitle />` in `(workspace)/layout.tsx` and
  `(utility)/layout.tsx`.
- **Gate:** `tsc` + lint clean; manual smoke: navigating between Chat/Knowledge/
  Book/Settings updates the browser tab title to `"<Page> · DeepTutor"`.

### Phase 3 — Feature C: co-writer doc-name override (optional, additive)
- 3.1 In the co-writer `[docId]` page, when a document title is known, call
  `useDocumentTitle(formatDocumentTitle(docName))` so the tab shows the doc.
  (Skip if it complicates the existing logic — non-essential.)
- **Gate:** `tsc` + lint clean.

### Phase 4 — i18n
- 4.1 Ensure page-name keys exist in `locales/en|zh/app.json`: most already do
  (`Chat`, `TutorBot`, `Co-Writer`, `Book`, `Knowledge`, `Space`, `Settings`);
  add any missing (`Notebook`, `Playground`).
- **Gate:** `npm run i18n:parity` OK.

### Phase 5 — Tests
- 5.1 `tests/route-title.test.ts`: `titleForPathname` (each nav route, nested
  path, `/notebook`, `/playground`, `/`, unknown) + `formatDocumentTitle`.
- 5.2 Extend `tests/e2e/compliance-and-ux.audit.ts` (best-effort): navigating to
  `/knowledge` yields a `document.title` containing "Knowledge" and "DeepTutor".
- **Gate:** `npm run test:node` green; audit best-effort.

### Phase 6 — Docs & final validation
- 6.1 Note the title mechanism in `components/ui/README.md` (or a comment).
- 6.2 Final: `tsc --noEmit`, `npm run lint` (no NEW problems), `npm run
  test:node`, `npm run i18n:parity`, `npm run audit` (best-effort against a
  started dev server). Clean temp artifacts; summarize.

---

## 5. Validation strategy per step
- After each phase: `tsc --noEmit` + `eslint` on changed files (zero NEW
  problems).
- Pure logic (`titleForPathname`, `formatDocumentTitle`): node unit tests
  (deterministic).
- Behavior: best-effort Playwright asserting `document.title` per route + manual
  dev-server smoke (the deterministic guarantee is the unit test; the title
  application is a 3-line hook).

## 6. Risk & reversibility
- Very low risk; additive. Pages are untouched except the optional co-writer
  override. A single client component drives the title; if it failed it would
  simply leave the existing static title.
- Frontend-only; no backend/infra/credentials; no new deps.
- Reversible: new `lib/` + `hooks/` + `components/common/RouteTitle.tsx` + two
  one-line layout mounts.

## 7. Permissions requested
1. Create branch `feature/web-route-titles`.
2. Add files: `lib/route-title.ts`, `hooks/useDocumentTitle.ts`,
   `components/common/RouteTitle.tsx`, `tests/route-title.test.ts`; edits to
   `app/(workspace)/layout.tsx`, `app/(utility)/layout.tsx`,
   `locales/en|zh/app.json`, the audit test, `components/ui/README.md`, and
   (optionally) the co-writer `[docId]` page.
3. Start a local Next.js dev server for best-effort Playwright audit + manual
   title smoke. Stopped after.

No new npm dependencies. No commits unless explicitly requested.

## 8. Out of scope (future)
Per-entity titles for chat sessions / books / bots (would need the entity name
threaded in); Open Graph / social meta tags; server `generateMetadata` for the
few server pages (the client mechanism already covers them uniformly).

---

## 9. Note on accumulated work
Several prior feature branches' changes remain uncommitted in the working tree
(plugin system, CLI, web primitives, command palette, error resilience, motion,
jump-to-latest, action-feedback). Recommend consolidating/committing these to
their branches soon to keep history clean; happy to help when you want.
