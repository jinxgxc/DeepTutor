# DeepTutor Web UX Plan — Motion Polish + Reduced-Motion Accessibility

**Status:** Ready to execute (awaiting permission)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Branch target:** new `feature/web-motion-polish`

---

## 1. Background & Investigation Summary

The web app uses motion heavily but has two concrete issues: a chunk of it is
**dead/no-op markup**, and there is **no reduced-motion accessibility support**.

### Confirmed gaps (evidence-based)

| # | Gap | Evidence |
|---|-----|----------|
| G1 | **`animate-in fade-in zoom-in-95 slide-in-from-bottom-2` are dead classes.** They're used on the overlays I and others built (`Modal`, `Toast`, `CommandPalette`, `ConfirmDialog`) but there is **no `tailwindcss-animate` plugin** (`tailwind.config.js` → `plugins: []`, not in `package.json`) and **no backing keyframes** in `globals.css`. So those overlays pop in instantly with no entrance animation. | grep: 4 files use `animate-in`; tailwind config; globals.css only defines `fade-in` + `session-pulse`. |
| G2 | **No `prefers-reduced-motion` support anywhere.** grep returns **0** matches across `app/`, `components/`, `lib/`, and `globals.css`. Yet the app ships 397 `transition-*`, 92 `animate-spin`, `animate-fade-in`, and a `session-pulse` (a scaling pulse). Users who enable "Reduce Motion" still get every animation — a WCAG 2.1 SC 2.3.3 (Animation from Interactions) concern. | grep counts. |
| G3 | **Inconsistent overlay entrance.** Because of G1, overlays have no shared, working enter transition; the `FilePreviewDrawer` squeeze (in `globals.css`) is the only deliberate motion, while modals/toasts/palette are static. | globals.css `chat-preview-shell`; overlay components. |

### Why this matters
- **G2 is an accessibility requirement.** Respecting `prefers-reduced-motion` is
  a baseline WCAG expectation; vestibular-sensitive users can be made
  nauseous by scaling/sliding/pulsing motion.
- **G1 is a polish gap.** The intent to animate overlays already exists in the
  markup — it just never worked. Making it real (lightweight, tasteful) improves
  perceived quality with near-zero risk since the end state is unchanged.

### Critical correctness constraint (from research)
A reduced-motion override must **never** leave elements stuck in their
pre-animation state (e.g. `opacity: 0`). The safe approach: animations are
purely additive (elements are fully visible at rest); the reduced-motion media
query collapses durations to ~0 so content still appears, just without movement.

### Assets to build on
- `globals.css` already has `@layer` structure, a `fade-in` keyframe, and the
  `session-pulse` animation — the new keyframes + reduced-motion block live here.
- Overlays already reference the `animate-in`/`fade-in`/`zoom-in-95`/
  `slide-in-from-bottom-2` class names — I'll back them with real CSS rather
  than change every component (minimal diff, maximal effect).
- No new dependency needed (we avoid adding `tailwindcss-animate`; a ~30-line
  CSS block covers exactly the utilities in use).

---

## 2. Best-practice features adopted (from research)

Per WCAG 2.3.3, AccessProof reduced-motion guidance, and CSS animation
conventions:
1. **Define the in-use `animate-in` utilities** (`fade-in`, `zoom-in-95`,
   `slide-in-from-bottom-2`) as real, composable keyframe animations scoped so
   the existing markup "just works". (Chosen.)
2. **Global `@media (prefers-reduced-motion: reduce)`** block that neutralizes
   animation + transition durations and the `session-pulse`/spinner motion —
   without hiding content (durations → 0.01ms, not display:none). (Chosen.)
3. **Keep spinners semantically spinning but minimal under reduced motion** —
   spinners convey "busy"; per guidance, reduce rather than fully remove, but a
   safe default is to stop continuous rotation/pulse under reduce. We will stop
   the decorative `session-pulse` and slow/stop `animate-spin` under reduce
   while keeping the spinner visible (still communicates loading via the
   `role="status"` label). (Chosen — conservative.)
4. **Respect reduced motion for overlay entrances** (modal/toast/palette/confirm
   appear instantly, no zoom/slide). (Chosen.)

Out of scope (future): framer-motion-based shared layout transitions; route
transition animations; richer micro-interactions on buttons/cards.

---

## 3. Feature Set (this plan)

### Feature A — Real `animate-in` entrance utilities  ← polish
Add scoped keyframes + utility classes in `globals.css` for the exact classes
already used by the overlays: `animate-in`, `fade-in`, `zoom-in-95`,
`slide-in-from-bottom-2`. Tasteful, fast (~150–200ms), composable.

### Feature B — Global `prefers-reduced-motion` guard  ← accessibility
A single `@media (prefers-reduced-motion: reduce)` block in `globals.css` that:
- collapses `animation-duration`/`transition-duration` to ~0 globally,
- disables the decorative `session-pulse` and the new entrance animations,
- keeps content fully visible (no stuck pre-animation states).

### Feature C — Verify overlays animate + degrade
Confirm the four overlays (Modal, Toast, CommandPalette, ConfirmDialog) visibly
animate in normally and appear instantly (no motion) under reduced motion.
No component code changes expected (CSS-only), but verify.

---

## 4. Detailed step-by-step plan (small, verifiable steps)

### Phase 0 — Setup
- 0.1 Create branch `feature/web-motion-polish`.
- 0.2 Baselines: `tsc --noEmit`, `npm run test:node`, `npm run i18n:parity`,
  `npm run lint` (record). (CSS-only changes won't affect tsc/tests, but record
  anyway.)
- **Gate:** baselines recorded.

### Phase 1 — Feature A: entrance animations
- 1.1 In `app/globals.css`, add keyframes: `enter-fade` (opacity 0→1),
  `enter-zoom` (scale .95→1 + fade), `enter-slide-up` (translateY 8px→0 + fade).
- 1.2 Define utilities so existing markup works:
  - `.animate-in` sets a base `animation-duration`/`easing`/`fill-mode`.
  - `.fade-in`, `.zoom-in-95`, `.slide-in-from-bottom-2` map to the keyframes
    (composable: `animate-in fade-in zoom-in-95`).
  - Scope carefully so it doesn't collide with Tailwind's own `animate-*`.
- **Gate:** `tsc` unaffected/clean; manual: open a modal/command palette and see
  a smooth fade+zoom entrance (dev server smoke).

### Phase 2 — Feature B: reduced-motion guard
- 2.1 Add `@media (prefers-reduced-motion: reduce)` to `globals.css`:
  - `*, *::before, *::after { animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important; transition-duration: 0.01ms
    !important; scroll-behavior: auto !important; }`
  - Explicitly neutralize `.session-pulse` (no scale/opacity pulse) and the new
    entrance utilities (final state, no movement).
  - Ensure nothing is left at `opacity: 0` / scaled / off-screen.
- **Gate:** `tsc` clean; manual: with OS "Reduce Motion" emulated, overlays
  appear instantly and the session pulse is static, content fully visible.

### Phase 3 — Feature C: verification
- 3.1 Manually verify the four overlays animate normally and degrade under
  reduced motion (Playwright can emulate via `reducedMotion: "reduce"`).
- 3.2 Extend `tests/e2e/compliance-and-ux.audit.ts` with a reduced-motion check:
  load with `reducedMotion: "reduce"`, open the command palette, assert the
  dialog is visible (i.e., not stuck hidden) — guards the "don't hide content"
  rule. (Best-effort — needs dev server.)
- **Gate:** audit best-effort green; manual smoke in both modes.

### Phase 4 — Docs & final validation
- 4.1 Document the motion utilities + reduced-motion policy in
  `components/ui/README.md` (or a short note in `globals.css` header comment).
- 4.2 Final: `tsc --noEmit`, `npm run lint` (no NEW problems), `npm run
  test:node`, `npm run i18n:parity`, `npm run audit` (best-effort). Clean temp
  artifacts; summarize.

---

## 5. Validation strategy per step
- After each phase: `tsc --noEmit` + `eslint` (CSS changes won't trip these, but
  confirm no regressions). 
- Visual behavior: Playwright with `use: { reducedMotion }` toggled, plus manual
  dev-server smoke. The key automated assertion is the **safety invariant**:
  under reduced motion, animated overlays are still *visible* (not stuck at
  opacity 0).
- No new unit-testable pure logic (CSS-only), so node tests just confirm no
  regression.

## 6. Risk & reversibility
- Very low risk; CSS-only, additive. Entrance animations were previously no-ops,
  so adding them only changes the first ~200ms of an overlay's appearance; the
  resting state is identical. The reduced-motion block is purely subtractive
  (shortens durations) and guarded to never hide content.
- Frontend-only; no backend/infra/credentials; no new deps.
- Reversible: a single `globals.css` block + a README note.

## 7. Permissions requested
1. Create branch `feature/web-motion-polish`.
2. Edit `app/globals.css` (add keyframes + utilities + reduced-motion block);
   edit `tests/e2e/compliance-and-ux.audit.ts` and `components/ui/README.md`.
3. Start a local Next.js dev server for best-effort Playwright audit + manual
   motion smoke (normal + reduced-motion emulation). Stopped after.

No new npm dependencies. No commits unless explicitly requested.

## 8. Out of scope (future)
framer-motion shared/layout transitions; route-change transitions; button/card
micro-interactions; a user-facing in-app "reduce motion" toggle (we honor the OS
setting, which is the standard).
