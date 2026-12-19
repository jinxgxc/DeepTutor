# DeepTutor Improvement Plan — CLI Progress Feedback (Spinners/Status)

**Status:** Draft (awaiting approval to execute)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Branch target:** new `feature/cli-progress-feedback` (off current state)
**Scope:** Give the `deeptutor` CLI live progress feedback during long-running,
blocking operations using Rich's `console.status` spinner. Strictly additive;
no behavior or output semantics removed.

---

## 1. Background & Investigation Summary

The DeepTutor CLI runs several operations that block for seconds to minutes with
**no live feedback** — the user sees one static line, then silence, with no
signal that work is ongoing (or whether it hung).

### Confirmed UX gaps (evidence-based)

| # | Gap | Evidence |
|---|-----|----------|
| G1 | **KB creation shows no progress.** `kb create` prints `Creating KB …` then runs `asyncio.run(initialize_knowledge_base(...))` silently — indexing can take minutes. | `deeptutor_cli/kb.py` `kb_create`. |
| G2 | **Document add is silent.** `kb add` prints `Adding N document(s)…` then blocks in `asyncio.run(add_documents(...))`. | `deeptutor_cli/kb.py` `kb_add`. |
| G3 | **KB search is silent.** `kb search` blocks in `asyncio.run(rag_search(...))` (embedding + retrieval + LLM synthesis) with no spinner. | `deeptutor_cli/kb.py` `kb_search`. |
| G4 | **No spinner primitive exists.** Grep for `console.status` / `rich.progress` / `Progress(` / `track(` in `deeptutor_cli/` returns nothing — the CLI has never used Rich's progress UI. | grep across repo: only non-CLI matches. |
| G5 | **`kb list` / `kb info` can be slow** (reads per-KB info) with no feedback. | `deeptutor_cli/kb.py` `kb_list`/`kb_info`. |

### Why this matters
"Is it working or frozen?" is the single most common CLI anxiety. A spinner with
an elapsed indicator is the standard, low-risk fix (Rich provides
`console.status`). It dramatically improves perceived responsiveness with no
change to behavior or output.

### Existing contracts to preserve
- All commands keep identical final output and exit codes.
- `--format json` paths must emit **clean machine-readable output** — the spinner
  must NOT write into stdout that a JSON consumer parses. Rich `status` renders
  to stderr-like transient lines, but we will additionally **suppress the spinner
  whenever `fmt == "json"`** to be safe.
- Non-TTY/CI/`CliRunner` runs must not emit spinner control characters. Rich
  auto-disables animation when not a terminal, but we will gate explicitly.
- The streaming `run`/`chat` renderers already show stage/progress events — they
  are NOT in scope (they already have feedback).

---

## 2. Popular / best-practice features considered

From Rich docs and common CLI conventions (pip, poetry, huggingface-cli):

1. **`console.status(msg, spinner=...)` context manager** — transient animated
   spinner that auto-clears on exit; disables itself on non-terminals. (Chosen —
   simplest, matches the blocking `asyncio.run` call sites perfectly.)
2. **`rich.progress.Progress` with a bar** — better for known-quantity loops
   (e.g. N documents). (Considered; deferred — the underlying async functions
   don't currently yield per-item callbacks to the CLI, so a determinate bar
   would be faked. Out of scope for this pass.)
3. **A reusable `status_spinner()` helper** — one place that gates on
   TTY + json-format so every command behaves consistently. (Chosen.)

Out of scope (future): determinate progress bars wired to real per-batch
callbacks from `initialize_knowledge_base` / `add_documents`; a global
`--quiet`/`--no-progress` flag.

---

## 3. Feature Set (this plan)

### Feature A — Reusable spinner helper  ← foundation
Add `status_spinner(message, *, enabled)` to `deeptutor_cli/common.py`: a context
manager returning Rich's `console.status` when enabled, else a no-op context.
"Enabled" = stdout is a TTY AND not JSON output mode.

### Feature B — Wrap KB blocking operations
Wrap the `asyncio.run(...)` calls in `kb create`, `kb add`, and `kb search` with
the spinner, with descriptive messages.

### Feature C — Spinner for slow listing/info
Wrap `kb list` and `kb info` info-gathering in a brief spinner (gated off for
JSON output).

---

## 4. Detailed step-by-step plan (small, verifiable steps)

### Phase 0 — Setup & safety
- **0.1** Create branch `feature/cli-progress-feedback`.
- **0.2** Baseline: `pytest tests/cli -q` green.
  - *Validation:* existing CLI tests pass.

### Phase 1 — Feature A: spinner helper
- **1.1** Add to `deeptutor_cli/common.py`:
  ```python
  @contextmanager
  def status_spinner(message: str, *, enabled: bool = True): ...
  ```
  - When `enabled` and `console.is_terminal`: yield `console.status(message,
    spinner="dots")`.
  - Else: yield a trivial null context (no output, no control chars).
  - Provide a helper `spinner_enabled(fmt: str) -> bool` returning
    `fmt != "json" and console.is_terminal`.
  - *Validation:* unit test that in non-TTY (CliRunner) the helper is a no-op and
    produces no spinner artifacts; that `spinner_enabled("json")` is False.

### Phase 2 — Feature B: KB blocking operations
- **2.1** `kb create`: wrap `asyncio.run(initialize_knowledge_base(...))` in
  `status_spinner(f"Indexing {n} document(s) into '{name}'…", enabled=...)`.
- **2.2** `kb add`: wrap `asyncio.run(add_documents(...))`.
- **2.3** `kb search`: wrap `asyncio.run(rag_search(...))` (gated off for json).
  - *Validation:* `pytest tests/cli/test_kb_cli.py -q` green; manual TTY smoke
    shows a spinner; `--format json` run produces clean parseable JSON (no
    spinner chars).

### Phase 3 — Feature C: slow listing/info
- **3.1** `kb list`: wrap the per-KB info gathering loop in a spinner (rich mode
  only). Keep JSON output spinner-free.
- **3.2** `kb info`: wrap the `mgr.get_info(name)` call.
  - *Validation:* `pytest tests/cli/test_kb_cli.py -q` green; JSON output clean.

### Phase 4 — Tests
- **4.1** Add `tests/cli/test_progress.py`:
  - `spinner_enabled("json")` is False; `spinner_enabled("rich")` reflects
    `console.is_terminal`.
  - `status_spinner(..., enabled=False)` yields a context that prints nothing.
  - A `kb list --format json` invocation via `CliRunner` still yields valid JSON
    (regression guard that the spinner never corrupts JSON).
- **4.2** Confirm existing `tests/cli/test_kb_cli.py` unchanged & green.
  - *Validation:* `pytest tests/cli -q` all pass.

### Phase 5 — Docs
- **5.1** Add a short note to `deeptutor_cli/README.md` that long operations show
  a progress spinner (auto-disabled for `--format json` and non-TTY).
  - *Validation:* re-read for accuracy.

### Phase 6 — Final validation
- **6.1** `pytest tests/cli tests/runtime -q`.
- **6.2** Import-smoke + a piped (non-TTY) `kb list --format json` to confirm no
  spinner control characters leak into JSON.
- **6.3** Clean up; summarize.

---

## 5. Risk & reversibility

- **Very low risk.** Purely additive presentation layer; no change to data, exit
  codes, or final output. The spinner is gated off for JSON and non-TTY, so
  scripts and tests are unaffected.
- **No production/infra/credential impact.** No network or destructive ops.
- **Reversible:** confined to `deeptutor_cli/common.py`, `deeptutor_cli/kb.py`,
  a new test file, and a README note.

---

## 6. Permissions requested before execution

1. **Create branch** `feature/cli-progress-feedback`.
2. **Edit** `deeptutor_cli/common.py`, `deeptutor_cli/kb.py`,
   `deeptutor_cli/README.md`; **add** `tests/cli/test_progress.py`.

Dev/test deps already installed. No commits unless you explicitly ask.

---

## 7. Out of scope (future)

- Determinate progress bars wired to real per-batch callbacks from KB indexing.
- A global `--quiet` / `--no-progress` flag.
- Spinners for `notebook`, `memory`, `provider` commands (can follow the same
  pattern later).
