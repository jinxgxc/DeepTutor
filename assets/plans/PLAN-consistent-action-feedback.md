# DeepTutor Web UX Plan — Consistent Action Feedback (Confirms + Copy)

**Status:** Ready to execute (awaiting permission)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Branch target:** new `feature/web-action-feedback`

---

## 1. Background & Investigation Summary

Two prior rounds added reusable primitives — a themed `ConfirmDialog` +
`useConfirm()` hook, and a `Toast` system + `useToast()` — but adoption is
partial. The result is **inconsistent feedback for user actions**: some
destructive actions use the themed dialog while most still use jarring native
`window.confirm`, and clipboard copies give inconsistent or no feedback.

### Confirmed gaps (evidence-based)

| # | Gap | Evidence |
|---|-----|----------|
| G1 | **11 raw `window.confirm()` calls remain across 7 files** for destructive deletes/clears, bypassing the themed `ConfirmDialog` (not theme-aware, blocks the thread, looks jarring). | grep: `ChatHistorySection` (1), `SkillsSection` (2), `QuestionBankSection` (2), `MemorySection` (1), `UtilitySidebar` (1), `agents/page` (2), `notebook/page` (2). |
| G2 | **Chat "copy assistant message" is fully silent** — success and failure both produce no user feedback (only `console.error`). Users can't tell if the copy worked. | `app/(workspace)/chat/[[...sessionId]]/page.tsx:copyAssistantMessage`. |
| G3 | **Inconsistent copy feedback across the app.** Of 4 `clipboard.writeText` sites, some show an inline "copied" check (KbFilePreview, FilePreviewDrawer, VisualizationViewer) and one shows nothing (chat). No shared success signal. | grep: 4 sites. |

### Why this matters
- **Confirmations:** a single destructive-action pattern (themed, accessible,
  keyboard-friendly) is more trustworthy and on-brand than native popups.
  Finishing the migration removes the last jarring `window.confirm` dialogs.
- **Copy feedback:** "did my copy work?" is a constant micro-frustration; a
  lightweight success toast (or consistent inline check) closes the loop. The
  chat copy being entirely silent is the worst offender.

### Assets to build on
- `useConfirm()` (`@/context/ConfirmContext`) — promise-based, `role="alertdialog"`,
  `destructive` variant, already mounted app-wide. 3 sites already migrated
  (WorkspaceSidebar, KnowledgePage, NotebooksSection) — proven pattern.
- `useToast()` (`@/context/ToastContext`) — `success`/`error`, ARIA live region,
  already mounted app-wide.
- i18n (`react-i18next`), parity enforced by `npm run i18n:parity`.
- Existing reused keys: `Cancel`, `Delete`, `Confirm`,
  `This action cannot be undone.`, `Failed to copy to clipboard`.

---

## 2. Best-practice features adopted (convention)

1. **Themed confirm for every destructive action** — `useConfirm({ destructive:
   true })`, returning a promise; proceed only on `true`. (Chosen — matches the 3
   already-migrated sites.)
2. **Copy → success toast** ("Copied") + error toast on failure, for the silent
   chat copy; keep existing inline-check sites as-is but ensure they don't
   regress. (Chosen — minimal, consistent.)
3. **No behavior change** beyond the feedback/dialog swap; identical guard logic
   (action proceeds only when confirmed). (Chosen.)

Out of scope (future): converting the inline-check copy sites to also toast
(they already give feedback); a global "undo" pattern; bulk-delete flows.

---

## 3. Feature Set (this plan)

### Feature A — Finish `window.confirm` → `useConfirm` migration (7 files)
Replace all 11 remaining native confirms with the themed destructive dialog,
preserving exact guard semantics.

### Feature B — Copy feedback via Toast (chat assistant copy)
Wire `useToast()` into the silent `copyAssistantMessage` (success "Copied",
error "Failed to copy to clipboard").

---

## 4. Detailed step-by-step plan (small, verifiable steps)

Each site migration is its own step with a typecheck gate, so integrity is
preserved incrementally.

### Phase 0 — Setup
- 0.1 Create branch `feature/web-action-feedback`.
- 0.2 Baselines: `tsc --noEmit`, `npm run test:node`, `npm run i18n:parity`,
  `npm run lint`.
- **Gate:** baselines recorded.

### Phase 1 — i18n keys
- 1.1 Add any missing keys used by the migrations to `locales/en|zh/app.json`:
  `"Copied"` (verify — likely exists), `"Delete this chat?"`,
  `"Delete this entry?"`, `"Delete this category?"`, `"Clear {{label}}?"`,
  `"Delete tag \"{{name}}\"?"`, `"Delete soul \"{{name}}\"?"`,
  `"Delete skill \"{{name}}\"?"`, `"Delete this chat history?"` — most already
  exist (they were the `confirm()` messages); only add genuinely new ones.
- **Gate:** `npm run i18n:parity` OK.

### Phase 2 — Feature B: chat copy feedback (smallest, isolated)
- 2.1 In `chat/[[...sessionId]]/page.tsx`: import `useToast`, call it, and in
  `copyAssistantMessage` show `toast.success(t("Copied"))` on success and
  `toast.error(t("Failed to copy to clipboard"))` on failure.
- **Gate:** `tsc` clean; lint clean; manual smoke (copy a message → toast).

### Phase 3 — Feature A: confirm migration (one file per step)
For each file: import `useConfirm`, call the hook in the component body, and
replace `if (!window.confirm(MSG)) return;` with
`const ok = await confirm({ title: MSG, message: t("This action cannot be
undone."), confirmLabel: t("Delete"|"Clear"), destructive: true }); if (!ok)
return;` (ensuring the enclosing function is `async`).
- 3.1 `components/space/ChatHistorySection.tsx` (1) → **gate** tsc.
- 3.2 `components/sidebar/UtilitySidebar.tsx` (1) → **gate** tsc.
- 3.3 `components/space/SkillsSection.tsx` (2: skill, tag) → **gate** tsc.
- 3.4 `components/space/QuestionBankSection.tsx` (2: entry, category) → **gate** tsc.
- 3.5 `components/space/MemorySection.tsx` (1: clear, label "Clear") → **gate** tsc.
- 3.6 `app/(utility)/notebook/page.tsx` (2: entry, category) → **gate** tsc.
- 3.7 `app/(workspace)/agents/page.tsx` (2: a multiline confirm + soul delete) →
  **gate** tsc. (Read the multiline one carefully — it may have richer text.)
- **Gate (each):** `tsc --noEmit` clean after every file; lint the file.

### Phase 4 — Verify no native confirms remain (in migrated scope)
- 4.1 `grep -rn "window.confirm" components app` → only intentional/none.
  (Any left are explicitly noted.)
- **Gate:** grep result reviewed.

### Phase 5 — Tests
- 5.1 No new pure logic (the confirm/toast hooks are React-coupled and already
  exist); rely on `tsc` + lint + the existing audit. Optionally extend the audit
  to assert that triggering a delete opens a `role="alertdialog"` (best-effort,
  needs seeded data → graceful skip).
- **Gate:** `npm run test:node` green (unchanged 113); audit best-effort.

### Phase 6 — Docs & final validation
- 6.1 Update `components/ui/README.md` adoption status (confirm migration
  complete across these sites; copy feedback).
- 6.2 Final: `tsc --noEmit`, `npm run lint` (no NEW problems vs baseline),
  `npm run test:node`, `npm run i18n:parity`, `npm run audit` (best-effort).
  Clean temp artifacts; summarize.

---

## 5. Validation strategy per step
- After EACH file migration: `tsc --noEmit` + `eslint <file>` (zero NEW problems).
- i18n: `npm run i18n:parity` after key additions.
- Behavior: manual dev-server smoke for the chat copy toast and one delete
  confirm; best-effort Playwright for the alertdialog. The risk is purely
  per-site wiring (async/await, hook placement), which tsc + lint catch.

## 6. Risk & reversibility
- Low risk; each change swaps a native confirm for the themed dialog or adds a
  toast, preserving guard semantics. Done file-by-file with a gate each, so a
  mistake is caught immediately and isolated.
- Frontend-only; no backend/infra/credentials; no new deps.
- Reversible per file.

## 7. Permissions requested
1. Create branch `feature/web-action-feedback`.
2. Edit: `app/(workspace)/chat/[[...sessionId]]/page.tsx`,
   `components/space/ChatHistorySection.tsx`,
   `components/sidebar/UtilitySidebar.tsx`,
   `components/space/SkillsSection.tsx`,
   `components/space/QuestionBankSection.tsx`,
   `components/space/MemorySection.tsx`,
   `app/(utility)/notebook/page.tsx`, `app/(workspace)/agents/page.tsx`,
   `locales/en|zh/app.json`, `components/ui/README.md`, and (optionally) the
   audit test.
3. Start a local Next.js dev server for best-effort audit + manual smoke.
   Stopped after.

No new npm dependencies. No commits unless explicitly requested.

## 8. Out of scope (future)
Converting inline-check copy sites to toasts; global undo; bulk-delete; any
non-destructive confirmations.
