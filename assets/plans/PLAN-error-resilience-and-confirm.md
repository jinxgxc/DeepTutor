# DeepTutor Web UX Plan — Error Resilience + Themed Confirm Dialog

**Status:** Ready to execute (awaiting permission)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Branch target:** new `feature/web-error-resilience`

---

## 1. Background & Investigation Summary

Two complementary resilience/UX gaps were found in the web frontend
(Next.js 16 App Router, React 19), both high-impact and broadly reusable.

### Confirmed gaps (evidence-based)

| # | Gap | Evidence |
|---|-----|----------|
| G1 | **No error boundaries anywhere.** A render-time error in any component crashes the app to a blank screen with no recovery. grep for `ErrorBoundary\|componentDidCatch` → **0 results**. | grep across `app/`, `components/`. |
| G2 | **No Next.js App Router error/not-found files.** `find app -name "error.tsx" -o -name "global-error.tsx" -o -name "not-found.tsx"` → **0 results**. The framework's built-in per-route recovery UI is entirely unused. | filesystem. |
| G3 | **17 raw `window.confirm()` calls** for destructive actions (delete session/notebook/skill/KB/bot/book/memory/question). Native dialogs are jarring, not theme-aware, not styleable, and block the JS thread. | grep across 11 files. |
| G4 | **No themed confirm dialog component** to replace them. grep for `ConfirmDialog\|ConfirmModal` → **0 results**. | grep. |

Affected confirm() files: `sidebar/UtilitySidebar.tsx`,
`sidebar/WorkspaceSidebar.tsx`, `knowledge/KnowledgePage.tsx`,
`space/ChatHistorySection.tsx`, `space/SkillsSection.tsx`,
`space/NotebooksSection.tsx`, `space/QuestionBankSection.tsx`,
`space/MemorySection.tsx`, `agents/page.tsx`, `book/page.tsx`,
`notebook/page.tsx`.

### Why this matters
- **G1/G2:** "Blank screen at crash" is the worst UX failure mode — the user
  loses all context with no path forward. Next.js App Router makes graceful
  per-route recovery (a friendly message + "Try again" that resets the segment)
  essentially free; not using it is a notable gap.
- **G3/G4:** Destructive confirmations are a frequent interaction. Native
  `confirm()` ignores the app's theme (light/dark/glass/snow), can't show rich
  context, and is increasingly throttled/abnormal in modern browsers. A themed,
  accessible confirm dialog is a standard, reusable upgrade.

### Assets to build on
- Next.js 16 App Router conventions: `app/**/error.tsx` (segment recovery,
  receives `{ error, reset }`), `app/global-error.tsx` (root fallback),
  `app/not-found.tsx`.
- The hardened, accessible `Modal` (`components/common/Modal.tsx`) added earlier
  (role="dialog", focus trap/restore) — the confirm dialog builds on it.
- The shared `Button` (focus-visible ring, variants incl. `danger`).
- The `Toast`/i18n/theme infrastructure from prior rounds.
- i18n parity enforced by `npm run i18n:parity`; node tests via
  `npm run test:node`; Playwright `ui-audit` via `npm run audit`.

---

## 2. Best-practice features adopted (from research)

Per Vercel Geist Error guidance + Next.js docs + WAI-ARIA alertdialog:
1. **Per-route `error.tsx`** with a friendly message + "Try again" (`reset()`),
   returning focus to the retry button. (Chosen.)
2. **`global-error.tsx`** root fallback (must render its own `<html>/<body>`).
   (Chosen.)
3. **`not-found.tsx`** for 404s. (Chosen.)
4. **Reusable `ErrorBoundary` class component** for finer-grained in-page
   widget isolation (optional adoption seed). (Chosen — small.)
5. **Themed confirm dialog** via `useConfirm()` hook + provider, using
   `role="alertdialog"` semantics, danger styling for destructive intent,
   keyboard (Enter confirms / Esc cancels), focus on the safe default. (Chosen.)

Out of scope (future): migrating ALL 17 confirm sites (we migrate a
representative subset + provide the hook for the rest); telemetry/error
reporting; retry/backoff for data fetches.

---

## 3. Feature Set (this plan)

### Feature A — App Router error & not-found files  ← highest impact
- `app/global-error.tsx` (root fallback).
- `app/(workspace)/error.tsx` and `app/(utility)/error.tsx` (segment recovery
  for the two main route groups).
- `app/not-found.tsx` (themed 404).
A shared presentational `ErrorState` component powers them for consistency.

### Feature B — Reusable `ErrorBoundary` component
`components/common/ErrorBoundary.tsx` (class component with `getDerivedStateFromError`
+ `componentDidCatch`) for isolating in-page widgets, with a `fallback` and reset.

### Feature C — Themed confirm dialog
`context/ConfirmContext.tsx` (`ConfirmProvider` + `useConfirm()`) +
`components/ui/ConfirmDialog.tsx` (built on `Modal`, `role="alertdialog"`,
danger variant). `useConfirm()` returns a promise resolving to boolean.

### Feature D — Migrate representative confirm() sites
Replace `window.confirm()` with `useConfirm()` in 3–4 representative files
(e.g. `WorkspaceSidebar` delete-chat, `NotebooksSection` delete,
`KnowledgePage` delete-KB), proving the pattern. Remaining sites tracked as
follow-up.

---

## 4. Detailed step-by-step plan (small, verifiable steps)

### Phase 0 — Setup
- 0.1 Create branch `feature/web-error-resilience`.
- 0.2 Baselines: `tsc --noEmit`, `npm run test:node`, `npm run i18n:parity`,
  `npm run lint` (record known pre-existing state).
- **Gate:** baselines recorded.

### Phase 1 — Feature A part 1: shared ErrorState + not-found
- 1.1 `components/common/ErrorState.tsx` — icon + title + message + optional
  "Try again" / "Go home" actions (uses shared `Button`, theme tokens, i18n).
- 1.2 `app/not-found.tsx` — themed 404 using `ErrorState` + link home.
- **Gate:** `tsc` clean; `/some-bogus-route` renders the themed 404 (manual smoke).

### Phase 2 — Feature A part 2: error.tsx files
- 2.1 `app/(workspace)/error.tsx` and `app/(utility)/error.tsx` — `"use client"`,
  receive `{ error, reset }`, render `ErrorState` with a "Try again" that calls
  `reset()`, and focus the retry button on mount (Geist guidance).
- 2.2 `app/global-error.tsx` — root fallback rendering its own `<html><body>`
  with a minimal inline `ErrorState` (cannot rely on providers/theme context).
- **Gate:** `tsc` clean; a deliberately-thrown test error in a dev page shows the
  recovery UI and "Try again" recovers (manual smoke, then revert the throw).

### Phase 3 — Feature B: ErrorBoundary component
- 3.1 `components/common/ErrorBoundary.tsx` — class component; props `fallback`
  (node or render-fn with reset) + optional `onError`. Default fallback uses
  `ErrorState`.
- **Gate:** `tsc` + lint clean; small unit-ish smoke (render a throwing child →
  fallback shown) if feasible without a browser.

### Phase 4 — Feature C: themed confirm dialog
- 4.1 `components/ui/ConfirmDialog.tsx` — built on `Modal`; `role="alertdialog"`,
  title + message, Cancel + Confirm (danger when `destructive`), keyboard
  (Enter=confirm, Esc=cancel), focus the Cancel (safe) button by default.
- 4.2 `context/ConfirmContext.tsx` — `ConfirmProvider` + `useConfirm()` returning
  `(options) => Promise<boolean>`; renders one dialog instance.
- 4.3 Mount `ConfirmProvider` once (root `layout.tsx`, inside I18n bridge so it
  can translate).
- **Gate:** `tsc` + lint clean; node unit test for the promise resolve/reject
  logic if extractable (pure state); manual smoke.

### Phase 5 — Feature D: migrate representative confirm() sites
- 5.1 Replace `window.confirm()` with `await confirm({...})` in 3–4 files
  (WorkspaceSidebar, NotebooksSection, KnowledgePage, + one more). Keep behavior
  identical (proceed only on confirm).
- **Gate:** `tsc` + lint clean; manual smoke that delete flows still gate on
  confirmation.

### Phase 6 — i18n
- 6.1 Add all new keys (error titles/messages, "Try again", "Go home",
  "Page not found", confirm titles/labels) to `locales/en|zh/app.json`.
- **Gate:** `npm run i18n:parity` OK.

### Phase 7 — Tests
- 7.1 Node unit tests for any extracted pure logic (confirm resolver,
  ErrorBoundary reset reducer if applicable).
- 7.2 Extend `tests/e2e/compliance-and-ux.audit.ts`: visiting a bogus route
  shows a themed not-found with a home link / accessible heading. (Best-effort —
  needs dev server.)
- **Gate:** `npm run test:node` green; audit best-effort.

### Phase 8 — Docs & final validation
- 8.1 Update `components/ui/README.md` (ConfirmDialog/useConfirm) and note the
  error files + ErrorBoundary in the relevant docs.
- 8.2 Final: `tsc --noEmit`, `npm run lint` (no NEW problems vs baseline),
  `npm run test:node`, `npm run i18n:parity`, `npm run audit` (best-effort
  against a started dev server). Clean temp artifacts; summarize.

---

## 5. Validation strategy per step
- After each phase: project `tsc --noEmit` + `eslint` on changed files
  (zero NEW problems vs. the recorded baseline; untranslatable symbols excepted).
- Pure logic: node unit tests.
- Behavior/a11y (error recovery, not-found, confirm dialog roles/focus):
  Playwright `ui-audit` best-effort; fall back to typecheck + unit + manual
  smoke (start dev server, throw a temporary error, verify recovery, revert).

## 6. Risk & reversibility
- Low risk; additive. New files (error/not-found/boundary/confirm) + a root
  provider mount + a few confirm() call-site swaps that preserve behavior.
- `global-error.tsx` is the only sensitive file (renders its own html/body) —
  kept minimal and provider-free per Next.js requirements.
- Frontend-only; no backend/infra/credentials.
- Reversible file-by-file.

## 7. Permissions requested
1. Create branch `feature/web-error-resilience`.
2. Add files: `components/common/ErrorState.tsx`,
   `components/common/ErrorBoundary.tsx`, `components/ui/ConfirmDialog.tsx`,
   `context/ConfirmContext.tsx`, `app/not-found.tsx`, `app/global-error.tsx`,
   `app/(workspace)/error.tsx`, `app/(utility)/error.tsx`, plus tests; edits to
   `app/layout.tsx`, ~4 confirm() call-site files, `locales/en|zh/app.json`,
   the audit test, and `components/ui/README.md`.
3. Start a local Next.js dev server for best-effort Playwright audit + manual
   error-recovery smoke (a temporary thrown error, reverted after). Stopped
   after validation.

No new npm dependencies. No commits unless explicitly requested.

## 8. Out of scope (future)
Migrating all 17 confirm() sites; error telemetry/reporting; data-fetch
retry/backoff; per-widget boundaries across every feature; offline/connection
banners.
