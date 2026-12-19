# DeepTutor Improvement Plan — Web UI/UX Design-System Foundations

**Status:** Draft (awaiting approval to execute)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Branch target:** new `feature/web-ui-ux`
**Scope:** Establish a small set of shared, accessible UI primitives for the
Next.js web app and adopt them in high-traffic, low-risk spots. Strictly
additive; no feature behavior removed. Targets the highest-leverage UI/UX gaps
found by a full component audit.

---

## 1. Background & Investigation Summary

The web app (`web/`, Next.js 16 + React 19 + Tailwind, 4 CSS-variable themes,
lucide-react, framer-motion, react-i18next) has a **near-absent design system**.
A full component audit found:

### Confirmed UI/UX gaps (evidence-based, with counts)

| # | Gap | Evidence |
|---|-----|----------|
| G1 | **No shared Spinner/Loading.** `Loader2 ... animate-spin` is duplicated **94×** across **47 files**. | grep across `web/**/*.tsx`. |
| G2 | **No toast/notification system.** 3 bespoke `useState("") + setTimeout(3500)` toast reimplementations (`space/MemorySection.tsx`, `settings/page.tsx`, `agents/page.tsx`); ~14 error paths go to `console.error` only; just 1 `role="alert"` in the whole app. No toast lib in `package.json`. | grep; package.json. |
| G3 | **Shared `Button` has no `focus-visible` ring AND is unused.** `web/components/ui/Button.tsx` lacks keyboard-focus styling; **0 files import it**; **336 raw `<button>`** across 62 files; focus-visible styling appears in only 3 files. | `ui/Button.tsx`; grep. |
| G4 | **`Modal` lacks dialog semantics.** `web/components/common/Modal.tsx` has no `role="dialog"`, `aria-modal`, `aria-labelledby`, or focus trap/restore; 14 raw `fixed inset-0` overlays bypass it entirely. | `common/Modal.tsx`; grep. |
| G5 | **Icon-only buttons missing `aria-label`.** Only 63 `aria-label` vs 336 raw buttons; many rely on `title=` only. | grep. |
| G6 | **No shared EmptyState / Skeleton / Input.** Empty/loading/error states are ad-hoc per feature; only 1 local `EmptyState` (BookLibrary); skeletons in 6 files. | grep. |

### Why this matters
These are the foundational ergonomics that affect every screen: consistent
loading feedback, visible error notifications, keyboard accessibility, and
accessible dialogs. Fixing them via shared primitives is high-impact and
low-risk because primitives are additive and adopted incrementally.

### Existing assets to build on
- CSS-variable theming (`globals.css`) + Tailwind tokens — primitives must use
  `var(--…)` tokens so all 4 themes work automatically.
- `clsx` + `tailwind-merge` are already dependencies — use for class composition.
- A Playwright `ui-audit` project already exists
  (`web/tests/e2e/compliance-and-ux.audit.ts`, `npm run audit`) — extend it.
- `web/tests/*.test.ts` node tests exist for pure helpers (`npm run test:node`).

---

## 2. Popular / best-practice features considered

Standard design-system primitives (Radix/shadcn conventions, WAI-ARIA APG):

1. **Spinner + LoadingState** — one primitive replacing 94 inline call sites. (Chosen.)
2. **Toast system via React context + provider** — APG status pattern
   (`role="status"`/`aria-live="polite"`, `role="alert"` for errors),
   auto-dismiss, stacking. No new dependency (build in-house, ~120 lines). (Chosen.)
3. **Button focus-visible ring** — `focus-visible:ring-2 ring-[var(--ring)]`,
   plus an `aria-label`-friendly `iconOnly` affordance. (Chosen.)
4. **Modal a11y hardening** — `role="dialog"`, `aria-modal`, `aria-labelledby`,
   focus trap + focus restore, per WAI-ARIA APG dialog pattern. (Chosen.)
5. **EmptyState primitive** — icon + title + description + optional action. (Chosen.)
6. **Spinner adoption sweep** — migrate a handful of the most-duplicated call
   sites to prove the primitive; full 47-file migration is follow-up. (Partial.)

Out of scope this pass (follow-up): migrating all 336 buttons / 14 raw overlays,
shared Input/Select/Tabs/Tooltip, framer-motion consolidation, full skeletons.

---

## 3. Feature Set (this plan)

### Feature A — `Spinner` + `LoadingState` primitive  ← foundation
`web/components/ui/Spinner.tsx`: a themed spinner (sizes sm/md/lg, optional
label, `role="status"` + visually-hidden text for a11y) and a `LoadingState`
wrapper that centers a spinner + optional message. Replaces the 94× inline
pattern.

### Feature B — Toast notification system
`web/components/ui/Toast.tsx` + `web/context/ToastContext.tsx`: a
`ToastProvider` + `useToast()` hook with `toast.success/error/info`,
auto-dismiss, ARIA live regions, stacking, and theme tokens. Mounted once in the
app shell. Migrate the 3 bespoke toast reimplementations.

### Feature C — `Button` a11y + adoption seed
Add `focus-visible` ring and `aria-busy` to the shared `Button`; adopt it in 2–3
representative call sites to validate it (not a full 336-site migration).

### Feature D — `Modal` accessibility hardening
Add `role="dialog"`, `aria-modal`, `aria-labelledby`, focus trap + focus
restore-on-close to the shared `Modal`. Backwards compatible (no prop changes).

### Feature E — `EmptyState` primitive
`web/components/ui/EmptyState.tsx`: shared empty-state (icon, title, body,
optional action button). Adopt in 1–2 spots.

---

## 4. Detailed step-by-step plan (small, verifiable steps)

### Phase 0 — Setup & safety
- **0.1** Create branch `feature/web-ui-ux`.
- **0.2** **Install web deps** (`npm install` in `web/`) so typecheck, lint,
  node tests, and the Playwright audit can run. (Permission requested — see §6.)
- **0.3** Baselines: `npm run test:node`, `npx tsc --noEmit` (project tsc),
  `npm run lint` — record green/known state before changes.

### Phase 1 — Feature A: Spinner + LoadingState
- **1.1** Create `web/components/ui/Spinner.tsx`:
  - `Spinner({ size, className, label })` → `Loader2` with `animate-spin`,
    wrapped in `role="status"` with an `sr-only` label (default "Loading").
  - `LoadingState({ message, className })` → centered spinner + optional message.
  - Use `var(--muted-foreground)` token; sizes map to `w-4/5/6`.
- **1.2** Add an `sr-only` utility to `globals.css` if not present (it is not).
  - *Validation:* add a pure unit test where feasible; typecheck; migrate 3
    high-duplication call sites (e.g. `KnowledgePage`, `space/MemorySection`,
    `SaveToNotebookModal`) and confirm visual parity via the dev server / audit.

### Phase 2 — Feature B: Toast system
- **2.1** Create `web/context/ToastContext.tsx` (`ToastProvider`, `useToast`).
  - State: array of `{ id, kind, message, duration }`; auto-remove via timeout;
    `toast.success/error/info/dismiss`.
- **2.2** Create `web/components/ui/Toast.tsx` (the viewport + item):
  - Fixed bottom-right stack; `aria-live="polite"` region for info/success,
    `role="alert"` for errors; close button with `aria-label`; theme tokens.
- **2.3** Mount `ToastProvider` in the app shell
  (`web/app/layout.tsx` or `context/AppShellContext` host) wrapping children.
- **2.4** Migrate the 3 bespoke toast implementations to `useToast()`
  (`space/MemorySection.tsx`, `settings/page.tsx`, `agents/page.tsx` —
  the last threads `onToast` to children; keep that prop but back it with the hook).
  - *Validation:* typecheck + lint; a node unit test for the reducer/auto-dismiss
    logic (pure function extracted); manual smoke that a success/error toast renders.

### Phase 3 — Feature C: Button a11y + seed adoption
- **3.1** Add to `Button`: `focus-visible:outline-none focus-visible:ring-2
  focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2
  focus-visible:ring-offset-[var(--background)]`, and `aria-busy={loading}`.
- **3.2** Adopt `Button` in 2–3 representative places (e.g. a modal footer action)
  to validate the primitive in context.
  - *Validation:* typecheck; audit confirms focusable elements show a ring.

### Phase 4 — Feature D: Modal a11y
- **4.1** Harden `Modal`: add `role="dialog"`, `aria-modal="true"`,
  `aria-labelledby` (generated id tied to the title), focus the dialog on open,
  trap Tab within it, and restore focus to the previously-focused element on close.
  Keep all existing props/behavior.
  - *Validation:* typecheck; extend the audit with a dialog-semantics check on a
    page that opens the shared Modal (Knowledge `CreateKbModal`).

### Phase 5 — Feature E: EmptyState
- **5.1** Create `web/components/ui/EmptyState.tsx` and adopt in 1–2 spots
  (e.g. notebook empty list — which the existing audit already probes).
  - *Validation:* typecheck; audit empty-state test still passes.

### Phase 6 — Tests
- **6.1** Add node unit tests (`web/tests/*.test.ts`) for the pure logic:
  toast reducer/auto-dismiss, spinner size mapping, any class-merge helper.
- **6.2** Extend `web/tests/e2e/compliance-and-ux.audit.ts` with:
  - focus-visible presence on primary buttons,
  - dialog has `role="dialog"` + `aria-modal` when open,
  - toast region exposes an ARIA live role.
  - *Validation:* `npm run test:node` green; `npm run audit` green (requires a
    running dev server — see §5 notes).

### Phase 7 — Docs & final validation
- **7.1** Add a short `web/components/ui/README.md` documenting the new
  primitives and usage.
- **7.2** Final: `npm run test:node`, `npx tsc --noEmit`, `npm run lint`,
  and `npm run audit` (if a dev server can be started). Summarize results.

---

## 5. Risk & reversibility

- **Low risk.** All new primitives are additive. Existing `Button`/`Modal`
  changes are backwards-compatible (no prop removals; only added a11y attrs and
  focus styles). Toast migration replaces 3 local implementations with a hook
  but preserves the same UX.
- **No backend/infra/credential impact.** Frontend-only.
- **Reversible:** confined to `web/components/ui/`, `web/context/ToastContext.tsx`,
  small edits to `Button.tsx`/`Modal.tsx`/`layout.tsx` + the 3 toast migrations
  + tests + docs.

### Validation environment notes
- `web/node_modules` is **not currently installed**; `npm run test:node` passed
  trivially because no compiled tests were present. Real validation
  (tsc/eslint/build/Playwright audit) requires `npm install` first (Phase 0.2).
- The Playwright `ui-audit` needs a running web server (`WEB_BASE_URL`). If a
  server cannot be started in this environment, I will fall back to typecheck +
  lint + node unit tests and clearly note the audit was not executed.

---

## 6. Permissions requested before execution

1. **Create branch** `feature/web-ui-ux`.
2. **Run `npm install` in `web/`** to enable typecheck/lint/tests/audit
   (modifies only `web/node_modules`; network download of declared deps — no new
   dependencies added to `package.json`).
3. **Add new files** under `web/components/ui/` and `web/context/`, plus small
   edits to `web/components/ui/Button.tsx`, `web/components/common/Modal.tsx`,
   `web/app/layout.tsx`, the 3 toast-bearing files, and `web/tests/`.

No commits will be made unless you explicitly ask.

---

## 7. Out of scope (future)

- Full migration of all 336 raw buttons and 14 raw modal overlays to shared
  primitives.
- Shared `Input`, `Select`, `Tabs`, `Tooltip`, `Badge`, `Switch` primitives.
- Skeleton loaders across all feature areas.
- framer-motion consolidation (currently used in only 1 file).
- Color-contrast remediation for small `--muted-foreground` text across themes.
