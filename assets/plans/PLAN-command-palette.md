# DeepTutor Web UX Plan — Command Palette (⌘K Quick Switcher)

**Status:** Ready to execute (awaiting permission)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Branch target:** new `feature/web-command-palette`

---

## 1. Background & Investigation Summary

DeepTutor's web app has **9 primary destinations** (Chat, TutorBot, Co-Writer,
Book, Knowledge, Space, Settings, Playground, Home) plus recent chat sessions —
all reachable **only by mouse** via the sidebar. There is **no keyboard-first
navigation, no global search, and no command palette**.

### Confirmed gaps (evidence-based)

| # | Gap | Evidence |
|---|-----|----------|
| G1 | **No command palette / quick switcher.** grep for `command.?palette\|cmdk\|cmd\+k\|hotkey\|shortcut` finds only local Ctrl+S save handlers and editor undo — no global navigation shortcut. | grep across repo. |
| G2 | **Navigation is mouse-only.** `SidebarShell.tsx` defines `PRIMARY_NAV` (6 entries) + `SECONDARY_NAV` (Settings) as `<Link>`s; the only way to switch areas or jump to a recent session is clicking. | `components/sidebar/SidebarShell.tsx`, `WorkspaceSidebar.tsx`. |
| G3 | **No keyboard theme switch / quick actions.** Theme (`lib/theme.ts`: light/dark/glass/snow) and "New chat" are only reachable through UI clicks. | `lib/theme.ts`, sidebar. |
| G4 | **No `cmdk`/palette dependency** — must be built in-house (project convention: no new deps unless essential; we built Toast in-house last round). | `web/package.json`. |

### Why this matters
The ⌘K command palette is now a baseline expectation in productivity apps
(Linear, Slack, GitHub, Figma, VS Code). For a multi-surface learning workspace
it's especially high-value: jump to any feature, any recent chat, switch theme,
or start a new chat — all without leaving the keyboard. It's self-contained,
additive, and discoverable.

### Assets to build on
- `PRIMARY_NAV` / `SECONDARY_NAV` route model already exists in `SidebarShell.tsx`
  — the palette will reuse the same destinations (extracted to a shared module
  so both stay in sync).
- `lib/theme.ts` `setTheme()` for theme actions.
- `lib/session-api.ts` `listSessions()` for recent-session entries.
- `next/navigation` `useRouter()` for navigation.
- The shared `Modal` is **not** ideal here (palette needs combobox semantics +
  an always-focused input), so the palette is a purpose-built dialog following
  WAI-ARIA combobox + dialog patterns — but it reuses the `.sr-only` utility,
  theme tokens, and `animate-in` classes added in prior rounds.
- i18n: all labels via `react-i18next` `t()`, keys added to `en`/`zh` `app.json`
  (parity enforced by `npm run i18n:parity`).

---

## 2. Best-practice features adopted (from research)

Per Vercel Geist Command Menu, shadcn/cmdk conventions, and WAI-ARIA APG:
1. **⌘K / Ctrl+K toggle** (the de-facto standard "kbar"). (Chosen.)
2. **Fuzzy/substring filter** as the user types. (Chosen — simple
   case-insensitive subsequence match; no dependency.)
3. **Keyboard nav**: ↑/↓ move highlight, Enter activates, Escape closes,
   wrap-around. (Chosen.)
4. **`aria-live="polite"` result count** + combobox roles
   (`role="combobox"`/`listbox"`/`option"`, `aria-activedescendant`). (Chosen.)
5. **Grouped results**: Navigation, Recent chats, Actions (New chat, switch
   theme). (Chosen.)
6. **Focus restore on close** + body scroll lock. (Chosen.)

Out of scope (future): page-stack / nested pages, recent-pages MRU persistence,
action search beyond navigation/theme/new-chat, mouse-hover highlight sync.

---

## 3. Feature Set (this plan)

### Feature A — Shared nav destination model  ← foundation
Extract `PRIMARY_NAV`/`SECONDARY_NAV` into `web/lib/nav-items.ts` (route, label
key, icon) and have `SidebarShell` import from it, so the palette and sidebar
never drift.

### Feature B — `useGlobalHotkey` for ⌘K / Ctrl+K
A small hook (`web/hooks/useCommandPalette` or a context) that listens for
⌘K/Ctrl+K globally (ignoring when typing in inputs unless it's the palette
itself), toggling palette open state. Mounted once in the workspace layout.

### Feature C — `CommandPalette` component
Purpose-built accessible combobox dialog: search input, grouped filtered
results (Navigation / Recent chats / Actions), full keyboard nav, ARIA roles +
live region, theme tokens, focus trap + restore.

### Feature D — Actions: New chat + Theme switch
Wire palette actions: "New chat" (router → /chat), and "Switch theme → light /
dark / glass / snow" via `setTheme()`.

### Feature E — Discoverability hint
A subtle `⌘K` affordance in the sidebar (expanded state) so the feature is
discoverable, with `aria-keyshortcuts`.

---

## 4. Detailed step-by-step plan (small, verifiable steps)

### Phase 0 — Setup
- 0.1 Create branch `feature/web-command-palette`.
- 0.2 Deps already installed (prior round). Baselines: `tsc --noEmit`,
  `npm run test:node`, `npm run i18n:parity`, `npm run lint` — record.
- **Gate:** baselines recorded.

### Phase 1 — Feature A: shared nav model + pure fuzzy filter
- 1.1 Create `web/lib/nav-items.ts` exporting `PRIMARY_NAV`, `SECONDARY_NAV`
  (route, labelKey, icon). Refactor `SidebarShell.tsx` to import them (no UI
  change).
- 1.2 Create `web/lib/command-filter.ts` — a pure `fuzzyMatch(query, text)` +
  `filterCommands(items, query)` (dependency-free, unit-testable).
- **Gate:** `tsc` clean; sidebar renders identically; unit test for fuzzy filter.

### Phase 2 — Feature C+D: CommandPalette component
- 2.1 `web/components/ui/CommandPalette.tsx`:
  - Props: `isOpen`, `onClose`, `sessions` (recent), and an injected
    `onNavigate`/`onAction` (or use `useRouter` + `setTheme` directly).
  - Structure: backdrop + centered panel; `role="dialog"` `aria-modal`;
    search `<input role="combobox" aria-expanded aria-controls
    aria-activedescendant>`; `<ul role="listbox">` of `role="option"` items.
  - Build a flat, grouped, filtered item list (Navigation, Recent chats,
    Actions). Highlight index state; ↑/↓/Enter/Escape handlers with wrap-around.
  - `aria-live="polite"` node announcing "N results".
  - Focus the input on open; restore focus on close; body scroll lock.
  - Theme tokens + `animate-in` classes.
- 2.2 Actions: New chat, Switch theme (4 options).
- **Gate:** `tsc` + lint clean on the file.

### Phase 3 — Feature B: global hotkey + mount
- 3.1 Create `web/context/CommandPaletteContext.tsx` (or a hook) that owns
  `open` state, the ⌘K/Ctrl+K global listener, and lazily loads recent sessions
  (via `listSessions`) when opened.
- 3.2 Mount the provider + `<CommandPalette/>` once in
  `web/app/(workspace)/layout.tsx` so it's available across all workspace routes.
- 3.3 Ensure ⌘K does not hijack typing in inputs/textarea except to open the
  palette (open is allowed from anywhere; closing via Escape).
- **Gate:** `tsc` + lint clean; manual smoke (dev server) that ⌘K opens/closes.

### Phase 4 — Feature E: discoverability hint
- 4.1 Add a small `⌘K` pill in the expanded sidebar header (button that opens
  the palette), with `aria-keyshortcuts="Meta+K Control+K"` and `aria-label`.
- **Gate:** `tsc` clean; i18n keys added.

### Phase 5 — i18n
- 5.1 Add all new label/placeholder/group/action keys to `locales/en/app.json`
  and `locales/zh/app.json`.
- **Gate:** `npm run i18n:parity` OK.

### Phase 6 — Tests
- 6.1 Node unit tests (`web/tests/command-filter.test.ts`): fuzzy match
  (subsequence, case-insensitivity, ordering), `filterCommands` grouping/empty.
- 6.2 Extend `web/tests/e2e/compliance-and-ux.audit.ts`: pressing ⌘K opens a
  `role="dialog"` with a `role="combobox"` input; Escape closes it; typing
  filters; an `aria-live` results node exists. (Best-effort — needs dev server.)
- **Gate:** `npm run test:node` green; audit best-effort.

### Phase 7 — Docs & final validation
- 7.1 Update `web/components/ui/README.md` with the CommandPalette + ⌘K usage.
- 7.2 Final: `tsc --noEmit`, `npm run lint` (no NEW problems), `npm run
  test:node`, `npm run i18n:parity`, and `npm run audit` (best-effort against a
  started dev server). Summarize; clean temp artifacts.

---

## 5. Validation strategy per step
- After each phase: project `tsc --noEmit` + `eslint` on changed files (compare
  against the known pre-existing lint baseline — add zero NEW problems).
- Pure logic (fuzzy filter): node unit tests.
- Behavior/a11y (open/close, roles, live region): Playwright `ui-audit`
  best-effort; fall back to typecheck + unit + manual smoke if no server.

## 6. Risk & reversibility
- Low risk; purely additive. The only refactor (Feature A) moves nav constants
  to a shared module with no behavior change. Palette is a new, self-contained
  overlay mounted in the workspace layout.
- Frontend-only; no backend/infra/credentials.
- Reversible: new `lib/`, `components/ui/`, `context/` files + a small sidebar
  edit + layout mount + locale additions + tests.

## 7. Permissions requested
1. Create branch `feature/web-command-palette`.
2. Add files: `lib/nav-items.ts`, `lib/command-filter.ts`,
   `components/ui/CommandPalette.tsx`, `context/CommandPaletteContext.tsx`,
   `tests/command-filter.test.ts`; edits to `SidebarShell.tsx`,
   `app/(workspace)/layout.tsx`, `locales/en|zh/app.json`,
   `tests/e2e/compliance-and-ux.audit.ts`, `components/ui/README.md`.
3. Start a local Next.js dev server for the best-effort Playwright audit
   (stopped after validation).

No new npm dependencies. No commits unless explicitly requested.

## 8. Out of scope (future)
Nested palette pages / page-stack; MRU recent-pages persistence; fuzzy search
over knowledge/notebook content; action search (rename/delete from palette);
mouse-hover↔keyboard highlight sync.
