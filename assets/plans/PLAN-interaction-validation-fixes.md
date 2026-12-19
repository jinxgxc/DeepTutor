# PLAN — User-Interaction Validation & Bug Fixes

Goal: validate all user interactions across the web frontend by reading the
code, then fix genuine bugs found. Work in small steps, validate after each.

## Validation baseline (already run)

- `tsc --noEmit` → clean (exit 0)
- `npm run test:node` → 120 pass
- `npm run lint` → 11 errors, 35 warnings (exit 0; lint is non-blocking)

Of the 11 lint errors, most are `react-hooks/set-state-in-effect` on
**intentional mount-time hydration** (reading `localStorage`, syncing external
state). Those are React-Compiler lint strictness, not interaction bugs, and
changing them risks behavior regressions — left as-is this round.

Three errors map to **genuine correctness / interaction bugs** and are fixed
here.

## Bugs to fix

### Step 1 — VisualizationViewer: setState inside useMemo (render-phase)
File: `web/components/visualize/VisualizationViewer.tsx` (`SvgRenderer`)
- `useMemo` calls `setError(...)` / `setError(null)` during render.
- `error` is fully derived from `svg`; store nothing — compute both
  `sanitizedSvg` and `error` from the memo and drop the `error` state.
- Validate: `tsc`, `eslint` on the file (errors 134/137 gone).

### Step 2 — CoWriterRecent: ref write during render
File: `web/components/sidebar/CoWriterRecent.tsx`
- `limitRef.current = limit` runs during render (flagged unsafe).
- Remove the ref; read `limit` directly in `refresh` and add it to the
  `useCallback` deps. Effects re-run if `limit` changes (rare, harmless).
- Validate: `tsc`, `eslint` on the file (error 36 gone).

### Step 3 — ConfirmDialog: Enter confirms even when Cancel is focused
File: `web/components/ui/ConfirmDialog.tsx`
- Initial focus is on Cancel (safe), but the dialog's `onKeyDown` intercepts
  Enter and always calls `onConfirm`. For destructive dialogs this means
  Enter triggers the destructive action while the user's focus is on Cancel.
- Fix: only auto-confirm on Enter for **non-destructive** dialogs. For
  destructive dialogs, let the focused button handle Enter natively (Cancel
  stays focused → Enter cancels). Escape still cancels in all cases.
- Validate: `tsc`, `npm run test:node`.

## Final validation

- `./node_modules/.bin/tsc --noEmit`
- `npm run test:node`
- `npm run lint` (error count drops from 11 → 8)
