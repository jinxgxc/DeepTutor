# DeepTutor Improvement Plan — Interactive CLI REPL UX

**Status:** Draft (awaiting approval to execute)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Scope:** Upgrade the `deeptutor chat` interactive REPL from a bare
`console.input()` prompt into a modern, ergonomic terminal experience using
`prompt_toolkit` (already a declared core dependency), plus targeted
discoverability improvements. Strictly additive; no behavior removed.

---

## 1. Background & Investigation Summary

DeepTutor's CLI (`deeptutor_cli/`) is one of three first-class entry points.
The interactive REPL lives in `deeptutor_cli/chat.py` and is the primary
hands-on surface for CLI users.

### Confirmed UX gaps (evidence-based)

| # | Gap | Evidence |
|---|-----|----------|
| G1 | **No command history.** Users cannot press ↑/↓ to recall previous messages, nor Ctrl-R to search. Each line is a fresh `console.input()`. | `deeptutor_cli/chat.py:95` `console.input("[bold green]You>[/] ")`. |
| G2 | **No autocompletion for slash-commands.** The REPL has ~10 slash commands (`/tool`, `/cap`, `/kb`, `/history`, `/notebook`, `/config`, `/regenerate`, …) but the user must type them perfectly from memory. | `_apply_command()` in `chat.py`; commands only documented in the opening panel. |
| G3 | **`prompt_toolkit` is a declared dependency but unused.** `pyproject.toml` core deps include `prompt_toolkit>=3.0.36`; the only consumer is... nothing. Confirmed via grep: sole match is the dependency declaration. | `pyproject.toml:33`; grep for `prompt_toolkit`/`PromptSession` finds no usage. |
| G4 | **No multi-line input.** Pasting or composing a multi-paragraph prompt is awkward; Enter always submits. | `console.input()` is single-line only. |
| G5 | **Unknown-command UX is weak.** A mistyped command prints a generic `Unknown command.` with no hint of valid commands or "did you mean". | `chat.py:_apply_command()` final branch. |
| G6 | **No in-REPL `/help`.** The command list is shown only once at startup; there is no way to re-display it without scrolling up. | Opening `Panel` only; no `/help` handler. |

### Why this matters
The REPL is the most-used interactive CLI surface. History + autocompletion are
table-stakes for any modern CLI tool (psql, ipython, http-prompt, etc.) and the
enabling library is *already installed*. This is high-leverage, low-risk UX.

### Existing contracts to preserve
- `_chat_repl(state)` drives the loop; `run_turn_and_render` / `regenerate_and_render`
  are reused unchanged.
- Slash commands and their semantics in `_apply_command` stay identical.
- `EOFError` / `KeyboardInterrupt` must still exit cleanly.
- Tests: `tests/cli/test_chat_cli.py` uses `typer.testing.CliRunner`; the REPL
  loop itself isn't unit-tested yet — new logic must be unit-testable without a TTY.

---

## 2. Popular / best-practice features considered

From prompt_toolkit docs and common REPL conventions (psql, ipython, http-prompt):

1. **`PromptSession` with `FileHistory`** — persistent up/down history + Ctrl-R
   reverse search across runs. (Chosen.)
2. **`AutoSuggestFromHistory`** — ghosted inline suggestion of the last matching
   entry. (Chosen — cheap, high value.)
3. **`Completer` for slash-commands** — Tab-completion of `/commands` and their
   sub-args (e.g. `/tool on <toolname>` completes from the live tool registry;
   `/cap <name>` completes from the capability registry). (Chosen, custom completer.)
4. **Multi-line via `Esc`+`Enter` or a `/multiline` toggle** — submit on Enter by
   default, allow multi-line composition. (Chosen — `prompt_continuation` + a
   key binding, conservative default.)
5. **Graceful fallback** — if stdin is not a TTY (pipes, CI, `CliRunner`), fall
   back to plain `input()`/`console.input()` so non-interactive usage and tests
   keep working. (Chosen — critical for test safety.)
6. **`/help` command + better unknown-command feedback.** (Chosen.)

Out of scope (future): full-screen TUI, syntax highlighting of input, mouse
support, themed bottom toolbar with live session usage (could layer on the
usage-cost-observability spec later).

---

## 3. Feature Set (this plan)

### Feature A — Prompt session abstraction with safe fallback  ← foundation
A small `deeptutor_cli/repl_prompt.py` module wrapping `prompt_toolkit`'s
`PromptSession`, exposing a single `read_input(prompt, *, multiline)` call that
degrades to `console.input()` when not attached to an interactive TTY.

### Feature B — Persistent command history
`FileHistory` stored under the path service's user root
(`~/.../data/user/cli_history`), giving ↑/↓ recall and Ctrl-R search across runs.

### Feature C — Slash-command autocompletion + auto-suggest
A custom `Completer` that completes slash-command names and context-aware
sub-arguments (tools from the tool registry, capabilities from the capability
registry, `on`/`off`, `none`, `add`/`clear`, `show`/`set`/`clear`), plus
`AutoSuggestFromHistory`.

### Feature D — Multi-line input
Default submit-on-Enter, with `Esc`+`Enter` (or a `/multiline` session toggle)
to compose multi-line messages, using `prompt_continuation` for clean wrapping.

### Feature E — `/help` + improved unknown-command feedback
In-REPL `/help` re-displays the command panel; unknown commands suggest the
closest valid command (difflib) and point to `/help`.

---

## 4. Detailed step-by-step plan (small, verifiable steps)

Each step ends with an explicit validation action. I will keep the existing
branch `feature/plugin-system` unless you prefer a fresh branch (see Permissions).

### Phase 0 — Setup & safety
- **0.1** Confirm working branch and that `prompt_toolkit==3.0.52` is importable
  in `.venv` (already verified during investigation).
- **0.2** Baseline: run `pytest tests/cli -q` to confirm green before changes.
  - *Validation:* existing CLI tests pass.

### Phase 1 — Feature A: prompt abstraction + fallback
- **1.1** Create `deeptutor_cli/repl_prompt.py` with a `ReplPrompt` class:
  - Constructor builds a `PromptSession` lazily; detects TTY via
    `sys.stdin.isatty()` (and a `force_plain` override for tests).
  - `read(prompt_text, *, multiline=False) -> str` — uses `PromptSession.prompt`
    when interactive, else strips Rich markup and calls `console.input`/`input`.
  - Translates `EOFError`/`KeyboardInterrupt` consistently (re-raised so the
    existing loop handles exit).
  - *Validation:* unit test `read()` in non-TTY mode returns piped input and
    raises `EOFError` at end-of-stream; `import deeptutor_cli.repl_prompt` clean.

### Phase 2 — Feature B: persistent history
- **2.1** Add `get_cli_history_file()` to `deeptutor/services/path_service.py`
  returning `get_user_root() / "cli_history"` (additive method).
- **2.2** Wire `FileHistory(str(path))` into the `PromptSession`. Create parent
  dir if missing; degrade to in-memory history on any IO error.
  - *Validation:* unit test that the history file path resolves under the user
    root; manual smoke (interactive) confirms ↑ recalls prior line.

### Phase 3 — Feature C: completion + auto-suggest
- **3.1** Implement a `SlashCommandCompleter(Completer)` in `repl_prompt.py`:
  - Completes `/`-prefixed command names from a static command spec.
  - For known commands, completes sub-args lazily: tools via
    `get_tool_registry().list_tools()`, capabilities via
    `get_capability_registry().list_capabilities()`, plus literals
    (`on`/`off`, `none`, `add`/`clear`, `show`/`set`/`clear`).
  - Registry lookups are wrapped in try/except → empty completions on failure
    (never break typing).
- **3.2** Attach the completer + `AutoSuggestFromHistory` to the session.
  - *Validation:* unit-test the completer directly with a fake `Document`
    (prompt_toolkit completers are testable without a TTY): typing `/` yields
    all commands; `/tool ` yields `on`/`off`; `/cap ` yields capability names.

### Phase 4 — Wire into the REPL (`chat.py`)
- **4.1** Replace `console.input(...)` with a module-level `ReplPrompt` instance,
  passing the command spec. Preserve the exact `You>` prompt and the
  `EOFError`/`KeyboardInterrupt` exit behavior.
- **4.2** Pass the live command spec (names + completion sources) so the completer
  stays in sync with the actual `_apply_command` handlers.
  - *Validation:* `pytest tests/cli -q` still green (CliRunner path uses the
    fallback); manual interactive smoke of a real `deeptutor chat`.

### Phase 5 — Feature D: multi-line input
- **5.1** Add a `/multiline on|off` REPL toggle in `_apply_command` and a
  `multiline` flag on `ChatState`; thread it into `ReplPrompt.read(...)`.
- **5.2** Configure `prompt_continuation` so wrapped lines show a clean `...`
  gutter. Document `Esc`+Enter to submit in multi-line mode in the help panel.
  - *Validation:* unit test the state toggle; manual interactive smoke composing
    a 3-line message.

### Phase 6 — Feature E: /help + unknown-command UX
- **6.1** Extract the command list into a single source of truth (a list of
  `(command, description)` tuples) used by BOTH the opening panel and a new
  `/help` handler. Update the opening panel to render from it.
- **6.2** On unknown command, use `difflib.get_close_matches` to suggest the
  nearest command and reference `/help`.
  - *Validation:* unit-test the suggestion helper (`/recap` → suggests
    `/regenerate`/`/refs`); `/help` handler returns the full command list.

### Phase 7 — Tests
- **7.1** Add `tests/cli/test_repl_prompt.py`:
  - fallback read in non-TTY mode,
  - completer completes command names and sub-args,
  - history file path resolution,
  - unknown-command suggestion helper,
  - multiline toggle on `ChatState`.
- **7.2** Ensure existing `tests/cli/test_chat_cli.py` remains unchanged & green.
  - *Validation:* `pytest tests/cli -q` all pass.

### Phase 8 — Docs
- **8.1** Update `deeptutor_cli/README.md` and the AGENTS.md CLI section to
  mention history, Tab-completion, Ctrl-R search, `/help`, and `/multiline`.
  - *Validation:* re-read for accuracy.

### Phase 9 — Final validation
- **9.1** `pytest tests/cli tests/runtime -q` (and broader `tests/` as env allows,
  excluding the known pre-broken `tests/api/test_solve_router.py` /
  `test_knowledge_router.py` config-collection errors and the optional-SDK
  tutorbot channel-schema tests).
- **9.2** Import-smoke: `python -m deeptutor_cli.main chat --help` and a piped
  non-TTY run to confirm graceful fallback.
- **9.3** Clean up temp files; summarize results.

---

## 5. Risk & reversibility

- **Low risk.** All changes are additive; the REPL keeps identical command
  semantics. The single behavioral switch (`console.input` → `ReplPrompt`) has a
  guaranteed non-TTY fallback that preserves current behavior for tests/pipes.
- **No production/infra/credential impact.** No network or destructive ops. The
  only new on-disk artifact is a plaintext CLI history file under the existing
  user data dir (same place chat history already lives).
- **Reversible:** confined to `deeptutor_cli/` + one additive path-service method
  + new tests + docs. Revertable file-by-file.

### Privacy note
The persistent history file stores the user's typed CLI inputs in plaintext
under `data/user/cli_history` (same trust zone as the existing
`chat_history.db`). I'll note this in the README and ensure it's git-ignored.

---

## 6. Permissions requested before execution

1. **Branch choice:** continue on the current `feature/plugin-system` branch, or
   create a new `feature/cli-repl-ux` branch. (I recommend a new branch to keep
   the plugin work isolated — please confirm.)
2. **Add new files** under `deeptutor_cli/` (`repl_prompt.py`), `tests/cli/`
   (`test_repl_prompt.py`), and small edits to `deeptutor_cli/chat.py`,
   `deeptutor/services/path_service.py`, `deeptutor_cli/README.md`, `AGENTS.md`.
3. **Create a plaintext CLI history file** under `data/user/` at runtime, and add
   it to `.gitignore`.

No commits will be made unless you explicitly ask. The dev/test deps are already
installed from the prior round.

---

## 7. Out of scope (future)

- Full-screen TUI / bottom toolbar with live session token+cost (would compose
  nicely with the `usage-cost-observability` spec).
- Input syntax highlighting and mouse support.
- Shell completion for the non-interactive `deeptutor` commands (Typer
  `--install-completion`).
