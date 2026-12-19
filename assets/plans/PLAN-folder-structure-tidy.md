# PLAN — Folder Structure Tidy

Goal: improve folder organization where it is genuinely messy, with zero
behavior change. The codebase is already mostly well-structured (domain-based
Python package, idiomatic Next.js `web/`, sorted `assets/`), so this is a
focused cleanup, not a rewrite.

All moves use the import-aware relocate so `@/...` and relative imports (incl.
node-test `../lib/...` imports) update automatically. Validate after each step.

## Targets

### Step 1 — `web/components/` loose files → feature subfolders
Everything in `components/` lives in a subfolder except three files:
- `Mermaid.tsx` → `components/common/Mermaid.tsx` (rendering primitive)
- `ThemeScript.tsx` → `components/common/ThemeScript.tsx` (app-shell concern)
- `SessionList.tsx` → `components/chat/SessionList.tsx` (renders chat sessions)

### Step 2 — `web/lib/*-api.ts` → `web/lib/api/`
Group the HTTP/resource clients (7 files):
`api.ts`, `book-api.ts`, `co-writer-api.ts`, `knowledge-api.ts`,
`notebook-api.ts`, `session-api.ts`, `skills-api.ts`.

### Step 3 — `web/lib/*-type(s).ts` → `web/lib/types/`
Group the type/model modules (7 files):
`book-types.ts`, `math-animator-types.ts`, `notebook-selection-types.ts`,
`quiz-question-type.ts`, `quiz-types.ts`, `research-types.ts`,
`visualize-types.ts`.

### Step 4 — Normalize plan filename
`assets/plans/iteration-plan.md` → `assets/plans/PLAN-iteration.md`
(matches the `PLAN-*.md` convention of every other plan).

## Validation after each step
- `./node_modules/.bin/tsc --noEmit`
- `npm run test:node`
Final: full `npm run lint` error count unchanged (8, all pre-existing).

## Explicitly NOT touching
- `deeptutor/` Python package (domain layout is clean; moves would break many
  imports, Docker, CI for no real gain).
- Root docs (`README`, `CONTRIBUTING`, `LICENSE`, `AGENTS.md`, `SKILL.md`) —
  conventionally live at root and are read there by tooling.
