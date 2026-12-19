# Iteration Plan — A Cooler DeepTutor UX (Tasteful Micro-Interactions)

**Status:** Ready to execute (awaiting permission)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Branch target:** new `feature/web-micro-interactions`

---

## 1. Read / Research / Analysis

DeepTutor now has solid UX *infrastructure* (design-system primitives, command
palette, error states, confirms, toasts, **real `animate-in` entrance utilities
+ a `prefers-reduced-motion` guard**, jump-to-latest, per-route titles). What it
still lacks is **delight** — the small motion/interaction touches that make an
app feel alive and responsive.

### Evidence (internal)
- **Micro-interactions are nearly absent:** across the whole app there are only
  ~8 `active:` states and **1** `hover:scale` (grep). Buttons give no tactile
  press feedback.
- **No message entrance animation:** chat messages appear instantly with no
  fade/rise (grep `animate-in` in `ChatMessages.tsx` → none). Message rows are
  keyed `${role}-${i}` and **mount once**, so a one-shot entrance is safe (won't
  replay on streaming re-renders).
- **Static nav:** sidebar nav items use `transition-colors` only — no subtle
  motion on hover/active.

### Research (external, conventions)
- Motion should be **subtle, fast (~150–200ms), and purposeful** (Material/Apple
  HIG, Vercel Geist). Press feedback (`active:scale`) and content entrance are
  the highest-ROI, lowest-risk touches.
- **Never animate against accessibility:** all additions must honor
  `prefers-reduced-motion` (already enforced by the global guard added earlier —
  `.animate-in` and transitions collapse under reduce).
- Keyboard-initiated actions shouldn't bounce; press-scale on pointer/active is
  fine and is disabled under reduced motion.

### Design constraints
- Build on existing `animate-in fade-in slide-in-from-bottom-2` utilities (now
  real) + the reduced-motion guard — **no new deps**, no framer-motion.
- Keep it tasteful: small scale deltas, short durations, no bounce.
- Must not regress chat streaming/auto-scroll: use **fade only** (no slide) for
  assistant messages to avoid fighting auto-scroll; a tiny rise is fine for user
  messages.

---

## 2. Feature Set (this iteration)

### Feature A — Tactile button press feedback
Add a subtle `active:scale-[0.97]` (+ smooth transition) to the shared `Button`
so clicks feel responsive. Reduced-motion-safe (transition collapses under
reduce).

### Feature B — Chat message entrance animation
Fade each newly mounted message row in (user: fade + tiny rise; assistant: fade
only to stay calm during streaming). One-shot per message mount.

### Feature C — Sidebar nav micro-interaction
Subtle press feedback on sidebar nav items/icons (`active:scale`, gentle
icon nudge on hover) — consistent with Feature A, reduced-motion-safe.

### Feature D — Reusable `press` utility (optional, ties it together)
A small `.press` utility class in `globals.css` (`active:scale` + transition,
auto-disabled under reduced motion) so future interactive elements can opt in
consistently.

---

## 3. Detailed step-by-step plan (small steps, each gated)

### Phase 0 — Setup
- 0.1 Create branch `feature/web-micro-interactions`.
- 0.2 Baselines: `tsc --noEmit`, `npm run test:node`, `npm run i18n:parity`,
  `npm run lint`.
- **Gate:** baselines recorded.

### Phase 1 — Feature D: `.press` utility (foundation)
- 1.1 In `app/globals.css`, add a `.press` utility:
  `transition: transform 120ms ease; active → scale(0.97)`.
  Add a `prefers-reduced-motion` override so `.press` does not transform under
  reduce (the global guard already shortens durations; make scale a no-op too).
- **Gate:** `tsc` unaffected; manual: an element with `.press` scales slightly
  on click and does not under reduced motion.

### Phase 2 — Feature A: shared Button press feedback
- 2.1 Add `active:scale-[0.97]` to `components/ui/Button.tsx` (alongside the
  existing transitions / focus-visible ring).
- **Gate:** `tsc` + lint clean; manual smoke (a Button depresses on click).

### Phase 3 — Feature B: chat message entrance
- 3.1 Add `animate-in fade-in` to the assistant message row wrapper
  (`<div key=... className="w-full">`) in `ChatMessages.tsx`.
- 3.2 Add `animate-in fade-in slide-in-from-bottom-2` to the `UserMessage` root
  wrapper (`<div className="flex justify-end">`).
- 3.3 Verify (live) that the entrance plays **once per message** and does not
  visibly replay on each streaming token, and does not fight auto-scroll.
- **Gate:** `tsc` + lint; live smoke with a seeded/echo message if possible,
  otherwise verify wrappers mount-once and the empty→first-message transition.

### Phase 4 — Feature C: sidebar nav micro-interaction
- 4.1 Add `.press` (or `active:scale-[0.97]`) to the sidebar nav `<Link>`/buttons
  in `SidebarShell.tsx` (both collapsed icon rail and expanded items), keeping
  the existing color transitions.
- **Gate:** `tsc` + lint; manual smoke (nav items depress on click).

### Phase 5 — Tests
- 5.1 No new pure logic (CSS/className-only). Extend the Playwright
  `ui-audit` (best-effort): assert a `.press`/`active:scale` utility is present
  on the page and that, under `reducedMotion: "reduce"`, the page still renders
  (safety invariant — no broken/hidden state). Reuse the existing reduced-motion
  describe.
- **Gate:** `npm run test:node` green (unchanged); audit best-effort.

### Phase 6 — Docs & final validation
- 6.1 Document the `.press` utility + motion touches in `components/ui/README.md`
  (under the existing "Motion & reduced-motion" section).
- 6.2 Final: `tsc --noEmit`, `npm run lint` (no NEW problems), `npm run
  test:node`, `npm run i18n:parity`, `npm run audit` (best-effort against a
  started dev server). Clean temp artifacts; summarize.

---

## 4. Validation strategy per step
- After each phase: `tsc --noEmit` + `eslint` on changed files (zero NEW
  problems vs. baseline).
- Visual behavior: dev-server smoke in normal + reduced-motion emulation; the
  deterministic guarantee is the reduced-motion safety invariant (content stays
  visible) already covered by the audit.
- Chat entrance specifically: confirm one-shot (no replay on streaming) via the
  keyed/mount-once wrappers + live observation.

## 5. Risk & reversibility
- Very low; CSS/className-only, additive, and reduced-motion-safe by
  construction. The chat entrance is the only behavior-adjacent change — kept to
  a one-shot fade (assistant) to avoid streaming/auto-scroll jank.
- Frontend-only; no backend/infra/credentials; no new deps.
- Reversible: a `globals.css` block + a few className additions.

## 6. Permissions requested
1. Create branch `feature/web-micro-interactions`.
2. Edit `app/globals.css`, `components/ui/Button.tsx`,
   `components/chat/home/ChatMessages.tsx`,
   `components/sidebar/SidebarShell.tsx`, the audit test, and
   `components/ui/README.md`.
3. Start a local Next.js dev server for best-effort audit + manual motion smoke
   (normal + reduced motion). Stopped after.

No new npm dependencies. No commits unless explicitly requested.

## 7. Out of scope (future)
framer-motion shared/layout transitions; route-change transitions; skeleton
loaders; confetti/celebratory effects; per-card hover-lift across all surfaces.

---

## 8. Note on accumulated work
The working tree carries several prior feature branches' uncommitted changes.
Recommend committing each to its branch soon; happy to help organize.
