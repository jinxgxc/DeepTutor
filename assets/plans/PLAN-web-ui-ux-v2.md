# DeepTutor Web UI/UX Plan — v2 (Finalized for Execution)

**Status:** Ready to execute (awaiting permission for branch + `npm install`)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Supersedes:** `PLAN-web-ui-ux.md` (v1) — same strategy, re-verified + sequenced
**Branch target:** new `feature/web-ui-ux`

---

## 0. Re-verification (this round)

Before finalizing, I re-checked the audited gaps are still present (nothing
changed under the plan):

| Metric | v1 audit | re-checked now | status |
|--------|----------|----------------|--------|
| Files importing shared `Button` | 0 | **0** | unchanged |
| Files with inline `animate-spin` spinner | 47 | **47** | unchanged |
| Files with raw `fixed inset-0` overlays | 14 | **14** | unchanged |
| Primitives in `components/ui/` | 1 (`Button.tsx`) | **1** | unchanged |
| `web/node_modules` installed | no | **no** | install needed |

The v1 findings hold. This v2 keeps the same five features and adds an explicit
execution sequence + acceptance gates per phase.

---

## 1. Problem (recap, evidence-based)

The Next.js web app has a near-absent design system:
- **G1** No shared Spinner — `Loader2 animate-spin` duplicated across **47 files**.
- **G2** No toast system — 3 bespoke `useState+setTimeout` toasts; ~14 errors go
  to `console.error` only; 1 `role="alert"` total; no toast lib.
- **G3** Shared `Button` has **no `focus-visible` ring** and **0 imports**; 336
  raw `<button>` across 62 files.
- **G4** `Modal` lacks `role="dialog"`/`aria-modal`/`aria-labelledby`/focus trap;
  14 raw overlays bypass it.
- **G5** Icon-only buttons frequently lack `aria-label` (63 labels vs 336 buttons).
- **G6** No shared `EmptyState`/`Skeleton`/`Input`.

All primitives must use CSS-variable tokens (`var(--…)`) so the 4 themes
(light/dark/glass/snow) work automatically. `clsx` + `tailwind-merge` are
already available.

---

## 2. Features & execution sequence

Order is dependency-driven: foundation primitives first, then a11y hardening,
then adoption seeds, then tests/docs.

### Phase 0 — Setup
- 0.1 Create branch `feature/web-ui-ux`.
- 0.2 `npm install` in `web/` (declared deps only; no new packages).
- 0.3 Baselines: `npx tsc --noEmit`, `npm run lint`, `npm run test:node` — record.
- **Gate:** baselines recorded (green or known-issues noted).

### Phase 1 — Feature A: `Spinner` + `LoadingState`  (addresses G1)
- 1.1 `web/components/ui/Spinner.tsx`:
  - `Spinner({ size?: "sm"|"md"|"lg", className?, label? })` → `Loader2`
    `animate-spin` in a `role="status"` wrapper with an `sr-only` label
    (default "Loading").
  - `LoadingState({ message?, className? })` → centered spinner + optional text.
  - Tokens: `text-[var(--muted-foreground)]`; sizes → `w-4/w-5/w-6`.
- 1.2 Add `.sr-only` utility to `globals.css` (absent today).
- 1.3 Seed-migrate 3 high-duplication sites (e.g. `KnowledgePage`,
  `space/MemorySection`, `SaveToNotebookModal`).
- **Gate:** `tsc` + `lint` clean; visual parity at migrated sites.

### Phase 2 — Feature B: Toast system  (addresses G2)
- 2.1 `web/context/ToastContext.tsx` — `ToastProvider` + `useToast()` with
  `success/error/info/dismiss`; pure reducer + auto-dismiss timers.
- 2.2 `web/components/ui/Toast.tsx` — bottom-right stack; `aria-live="polite"`
  for info/success, `role="alert"` for errors; close button w/ `aria-label`;
  theme tokens.
- 2.3 Mount `ToastProvider` once in `web/app/layout.tsx` (wrapping children).
- 2.4 Migrate the 3 bespoke toasts (`space/MemorySection.tsx`,
  `settings/page.tsx`, `agents/page.tsx`) to `useToast()`; keep `onToast` prop
  signature but back it with the hook.
- **Gate:** `tsc` + `lint` clean; node unit test for the reducer/auto-dismiss.

### Phase 3 — Feature C: `Button` a11y + seed adoption  (addresses G3/G5)
- 3.1 Add `focus-visible:outline-none focus-visible:ring-2
  focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2
  focus-visible:ring-offset-[var(--background)]` and `aria-busy={loading}`.
- 3.2 Adopt `Button` in 2–3 representative spots (e.g. a modal footer action).
- **Gate:** `tsc` clean; focus ring visible on adopted buttons.

### Phase 4 — Feature D: `Modal` a11y hardening  (addresses G4)
- 4.1 Add `role="dialog"`, `aria-modal="true"`, `aria-labelledby` (id tied to
  title), focus-into-dialog on open, Tab focus trap, focus restore on close.
  Backwards compatible — no prop changes.
- **Gate:** `tsc` clean; audit dialog-semantics check passes for `CreateKbModal`.

### Phase 5 — Feature E: `EmptyState`  (addresses G6)
- 5.1 `web/components/ui/EmptyState.tsx` (icon + title + body + optional action);
  adopt in 1–2 spots (e.g. notebook empty list the audit already probes).
- **Gate:** `tsc` clean.

### Phase 6 — Tests
- 6.1 Node unit tests (`web/tests/*.test.ts`): toast reducer/auto-dismiss,
  spinner size mapping, any class-merge helper.
- 6.2 Extend `web/tests/e2e/compliance-and-ux.audit.ts`: focus-visible on
  primary buttons, dialog `role`/`aria-modal` when open, toast ARIA live region.
- **Gate:** `npm run test:node` green; `npm run audit` green **if** a dev server
  can run (else documented as not-run).

### Phase 7 — Docs & final validation
- 7.1 `web/components/ui/README.md` documenting the primitives.
- 7.2 Final: `npx tsc --noEmit`, `npm run lint`, `npm run test:node`, `npm run
  audit` (best-effort). Summarize.

---

## 3. Validation strategy per step
- After every phase: project `tsc --noEmit` + `eslint` on changed files.
- Pure logic (toast reducer, spinner sizing): node unit tests.
- Semantics/a11y (focus ring, dialog roles, toast live region): Playwright
  `ui-audit` — best-effort, requires a running server; fall back + flag if not.

## 4. Risk & reversibility
- Low risk; all additive. `Button`/`Modal` edits are backwards-compatible
  (added a11y attrs + focus styles only). Toast migration preserves UX.
- Frontend-only; no backend/infra/credentials.
- Reversible file-by-file (new `ui/` + `context/` files; small edits elsewhere).

## 5. Permissions requested
1. Create branch `feature/web-ui-ux`.
2. Run `npm install` in `web/` (declared deps only — **no** new `package.json` entries).
3. Add files under `web/components/ui/`, `web/context/`; edit `Button.tsx`,
   `Modal.tsx`, `layout.tsx`, the 3 toast files, and `web/tests/`.

No commits unless explicitly requested.

## 6. Out of scope (future)
Full 336-button / 14-overlay migration; `Input`/`Select`/`Tabs`/`Tooltip`/
`Badge`/`Switch`; full skeletons; framer-motion consolidation; contrast sweep.
