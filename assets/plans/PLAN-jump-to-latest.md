# DeepTutor Web UX Plan — "Jump to Latest" Chat Scroll Button

**Status:** Ready to execute (awaiting permission)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Branch target:** new `feature/web-jump-to-latest`

---

## 1. Background & Investigation Summary

The chat surface auto-scrolls to follow streaming responses and correctly
**pauses** auto-scroll when the user scrolls up to read earlier messages
(`useChatAutoScroll` tracks `shouldAutoScrollRef` via an 80px-from-bottom
threshold). But there is **no affordance to jump back to the latest message** —
the user must manually scroll all the way down. This is a standard chat pattern
(ChatGPT, Slack, Discord, Linear all show a floating "scroll to bottom" button).

### Confirmed gaps (evidence-based)

| # | Gap | Evidence |
|---|-----|----------|
| G1 | **No "jump to latest" / scroll-to-bottom button.** grep for `scrollToBottom\|scroll-to-bottom\|jump to` finds only the internal hook; no UI button anywhere. | grep; `hooks/useChatAutoScroll.ts`. |
| G2 | **`scrollToBottom` is computed but never exposed.** The hook returns `scrollToBottom`, yet the chat page destructures only `containerRef`/`endRef`/`shouldAutoScrollRef`/`handleScroll` — it doesn't even pull `scrollToBottom`, so there's no way to programmatically return to the bottom. | `app/(workspace)/chat/[[...sessionId]]/page.tsx:457-460`. |
| G3 | **The "is at bottom" signal is internal-only (`useRef`).** `shouldAutoScrollRef` is a ref (no re-render), so the UI can't react to "user scrolled away from bottom." A small state mirror is needed to drive button visibility. | `hooks/useChatAutoScroll.ts:handleScroll`. |

### Why this matters
During long streaming answers (Deep Solve / Deep Research can stream for a
while), users frequently scroll up to re-read. Auto-scroll correctly stops, but
then new content keeps arriving below the fold with no signal and no quick way
back. A floating button that appears only when scrolled-up — and optionally
shows a "new messages" hint — is a high-value, low-risk, expected affordance.

### Assets to build on
- `useChatAutoScroll` already has `containerRef`, `scrollToBottom`,
  `handleScroll`, and the 80px threshold logic — I extend it to also expose a
  reactive `isAtBottom` state (without changing existing behavior).
- The chat page already renders the scroll container + composer; the button
  mounts relative to that container.
- Existing design tokens, `lucide-react` (`ArrowDown`/`ChevronDown`), the new
  reduced-motion-aware transitions, and i18n (`react-i18next`).

---

## 2. Best-practice features adopted (from research/convention)

Standard chat "scroll to bottom" UX (ChatGPT/Slack/Discord):
1. **Floating circular button**, bottom-center/right above the composer,
   visible **only when the user is scrolled up** (not at bottom). (Chosen.)
2. **Click → smooth scroll to bottom** and re-enable auto-follow. (Chosen.)
3. **Accessible**: real `<button>` with `aria-label`, focus-visible ring,
   keyboard-activatable. (Chosen.)
4. **Respects reduced motion** (uses the existing transition utilities which the
   reduced-motion guard already neutralizes). (Chosen.)
5. **Subtle entrance** via the existing `animate-in fade-in` utilities (now real
   after the motion-polish round). (Chosen.)

Out of scope (future): unread-message counter/badge; "N new messages since you
scrolled" text; applying the same button to the TutorBot chat or Book chat
panels (same hook can be reused later).

---

## 3. Feature Set (this plan)

### Feature A — Expose a reactive `isAtBottom` from the hook
Extend `useChatAutoScroll` to also return an `isAtBottom` boolean state
(mirrors the existing `shouldAutoScrollRef` threshold), updated in
`handleScroll` and after programmatic scrolls. No behavior change to existing
consumers (purely additive return value).

### Feature B — `JumpToLatestButton` component
A small, accessible, theme-aware floating button (`components/chat/home/
JumpToLatestButton.tsx`) shown when not at bottom; clicking scrolls to bottom.

### Feature C — Wire it into the chat page
Pull `scrollToBottom` + `isAtBottom` from the hook; render the button over the
messages area (only when `hasMessages && !isAtBottom`); on click, scroll to
bottom and set `shouldAutoScrollRef.current = true` to resume auto-follow.

---

## 4. Detailed step-by-step plan (small, verifiable steps)

### Phase 0 — Setup
- 0.1 Create branch `feature/web-jump-to-latest`.
- 0.2 Baselines: `tsc --noEmit`, `npm run test:node`, `npm run i18n:parity`,
  `npm run lint` (record).
- **Gate:** baselines recorded.

### Phase 1 — Feature A: reactive `isAtBottom` (+ unit-testable threshold)
- 1.1 Extract the pure threshold check into a tiny helper
  `lib/chat-scroll.ts` → `isNearBottom(scrollHeight, scrollTop, clientHeight,
  threshold=80): boolean` (unit-testable, no DOM).
- 1.2 In `useChatAutoScroll`: add `const [isAtBottom, setIsAtBottom] =
  useState(true)`; update it in `handleScroll` (via `isNearBottom`) and after
  `scrollToBottom`. Keep `shouldAutoScrollRef` exactly as-is. Return
  `isAtBottom` additionally.
- **Gate:** `tsc` clean; node unit test for `isNearBottom`; existing chat
  behavior unchanged (manual smoke later).

### Phase 2 — Feature B: JumpToLatestButton
- 2.1 `components/chat/home/JumpToLatestButton.tsx`: props `{ visible:boolean;
  onClick:()=>void }`. Renders a circular `<button>` with `ArrowDown`,
  `aria-label={t("Jump to latest")}`, focus-visible ring, `animate-in fade-in`,
  positioned via the parent (absolute). Returns `null` when not visible.
- **Gate:** `tsc` + lint clean.

### Phase 3 — Feature C: wire into chat page
- 3.1 Destructure `scrollToBottom` + `isAtBottom` from `useChatAutoScroll`.
- 3.2 Wrap the messages scroll container in a `relative` positioned parent (or
  reuse existing) and render `<JumpToLatestButton visible={hasMessages &&
  !isAtBottom} onClick={() => { shouldAutoScrollRef.current = true;
  scrollToBottom("smooth"); }} />` anchored bottom-center above the composer.
- **Gate:** `tsc` + lint clean; manual smoke: scroll up during/after a message →
  button appears; click → smooth-scrolls to bottom and resumes auto-follow.

### Phase 4 — i18n
- 4.1 Add `"Jump to latest"` to `locales/en|zh/app.json`.
- **Gate:** `npm run i18n:parity` OK.

### Phase 5 — Tests
- 5.1 Node unit tests (`tests/chat-scroll.test.ts`) for `isNearBottom`
  (at bottom, scrolled up, exact threshold, zero-height edge).
- 5.2 Extend `tests/e2e/compliance-and-ux.audit.ts` (best-effort): the
  jump-to-latest button, when present, is a labelled, focusable button. (Likely
  needs seeded messages; gate behind a graceful skip if not reachable.)
- **Gate:** `npm run test:node` green; audit best-effort.

### Phase 6 — Docs & final validation
- 6.1 Note the button + reusable hook signal in `components/ui/README.md` or a
  short comment.
- 6.2 Final: `tsc --noEmit`, `npm run lint` (no NEW problems), `npm run
  test:node`, `npm run i18n:parity`, `npm run audit` (best-effort). Clean temp
  artifacts; summarize.

---

## 5. Validation strategy per step
- After each phase: `tsc --noEmit` + `eslint` on changed files (zero NEW
  problems vs. baseline).
- Pure logic (`isNearBottom`): node unit tests.
- Behavior/a11y (button appears when scrolled up, scrolls to bottom, labelled):
  manual dev-server smoke + best-effort Playwright. The deterministic automated
  piece is the unit test; the e2e is best-effort (depends on seeded chat data).

## 6. Risk & reversibility
- Low risk; additive. The hook change only adds a returned value + a state
  setter in the existing `handleScroll`; `shouldAutoScrollRef` semantics are
  untouched, so auto-scroll behavior is preserved.
- Frontend-only; no backend/infra/credentials; no new deps.
- Reversible: new helper + component + a few lines in the hook and chat page.

## 7. Permissions requested
1. Create branch `feature/web-jump-to-latest`.
2. Add files: `lib/chat-scroll.ts`,
   `components/chat/home/JumpToLatestButton.tsx`, `tests/chat-scroll.test.ts`;
   edits to `hooks/useChatAutoScroll.ts`,
   `app/(workspace)/chat/[[...sessionId]]/page.tsx`, `locales/en|zh/app.json`,
   the audit test, and `components/ui/README.md`.
3. Start a local Next.js dev server for best-effort Playwright audit + manual
   scroll smoke. Stopped after.

No new npm dependencies. No commits unless explicitly requested.

## 8. Out of scope (future)
Unread-message counter/badge; "N new messages" text; reusing the button in
TutorBot/Book chat panels; finishing the remaining raw `window.confirm` sites
(separate tracked follow-up).
