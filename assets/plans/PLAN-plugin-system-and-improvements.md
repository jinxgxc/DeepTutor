# DeepTutor Improvement Plan — Plugin System Restoration & Supporting Enhancements

**Status:** Draft (awaiting approval to execute)
**Author:** Kiro (agent-assisted)
**Date:** 2026-06-09
**Scope:** Close the largest doc/code drift (the missing plugin system) and add focused, low-risk improvements that increase extensibility and correctness.

---

## 1. Background & Investigation Summary

DeepTutor is an agent-native learning companion with a clean two-layer model:

- **Level 1 — Tools** (`deeptutor/tools/builtin/`): 7 single-function tools
  (`rag`, `web_search`, `code_execution`, `reason`, `brainstorm`, `paper_search`,
  `geogebra_analysis`).
- **Level 2 — Capabilities** (`deeptutor/capabilities/`): 6 multi-step pipelines
  (`chat`, `deep_solve`, `deep_question`, `deep_research`, `math_animator`, `visualize`).

Entry points: Typer CLI (`deeptutor_cli/`), FastAPI + unified WebSocket
(`deeptutor/api/`), and a Python SDK facade (`deeptutor/app/`).

### Confirmed gaps (evidence-based)

| # | Gap | Evidence |
|---|-----|----------|
| G1 | **Plugin system is missing but wired-in.** `deeptutor/plugins/` package, `loader.py`, and manifest discovery do not exist, yet three consumers import them and silently swallow the `ImportError`. | `capability_registry.py:_load_plugin_hooks()`, `api/routers/plugins_api.py:_discover_plugins()`, `AGENTS.md` plugin authoring docs. `file_search` for `deeptutor/plugins` → "No files found". |
| G2 | **Doc drift in AGENTS.md.** Lists 3 capabilities (chat/deep_solve/deep_question) but 6 are registered; calls `deep_research` a plugin though it is now a built-in capability. | `runtime/bootstrap/builtin_capabilities.py` registers 6; `capabilities/deep_research.py` exists as a built-in. |
| G3 | **No plugin authoring scaffold/validation.** Even once the loader exists, authors have no `deeptutor plugin new` scaffold and no manifest validation/error surfacing. | `deeptutor_cli/plugin.py` only has `list`/`info`. |

### Existing consumer contract the loader MUST satisfy

`capability_registry.load_plugins()` expects a module `deeptutor.plugins.loader`
exposing:

- `discover_plugins() -> list[Manifest]` where each `Manifest` has at least:
  `.name`, `.entry` (used as `manifest.entry.endswith("tool.py")`).
- `load_plugin_capability(manifest) -> BaseCapability | None`.

`api/routers/plugins_api.py` additionally reads on each manifest:
`.name`, `.type`, `.description`, `.stages`, `.version`, `.author`.

> Design constraint: the new loader must be **backward-compatible** with these
> existing call sites — no changes required to the two consumers beyond what is
> already there. Both already guard imports defensively, so adding the package
> simply "lights them up".

---

## 2. Popular / best-practice features considered

From a survey of Python plugin-architecture and agent-framework practice
(entry_points-based discovery, manifest contracts, abstract-class plugin
contracts, sandboxing for agent tools — see Pluggy, Python Packaging entry-point
spec, agent-SDK sandbox guidance):

1. **Directory + manifest discovery** (low friction, matches AGENTS.md docs) —
   chosen as the primary mechanism. Plugins live in `deeptutor/plugins/<name>/`
   with `manifest.yaml` + `capability.py` (or `tool.py`).
2. **`entry_points` discovery** for pip-installed third-party plugins —
   added as a *secondary*, optional source so external packages can register
   plugins. (Pattern already used by `tutorbot/channels/registry.py:discover_plugins()`.)
3. **Manifest validation with clear error surfacing** — invalid manifests should
   produce actionable log warnings, not silent skips.
4. **Author scaffolding command** (`deeptutor plugin new <name>`) — lowers the
   barrier to contributing, common in mature plugin ecosystems.

Sandboxing of plugin code execution is **out of scope** for this plan (plugins
are trusted, locally-authored code, consistent with the existing trust model);
noted as a future consideration.

---

## 3. Feature Set (this plan)

### Feature A — Plugin loader package (`deeptutor/plugins/`)  ← primary
Restore the documented plugin system so directory-based plugins are discovered
and loaded as capabilities/tools, satisfying the existing consumer contract.

### Feature B — Plugin manifest model + validation
A typed `PluginManifest` with required/optional fields and a `from_yaml`
loader that validates and reports errors clearly.

### Feature C — Reference example plugin + tests
A minimal `hello_world` example plugin proving the end-to-end path, plus unit
tests for discovery, loading, and validation.

### Feature D — CLI authoring scaffold (`deeptutor plugin new`)
Generate a plugin skeleton (`manifest.yaml` + `capability.py`) into the plugins
directory, and improve `plugin list` to show discovered plugins.

### Feature E — Documentation alignment (AGENTS.md)
Fix the capability list, correct the `deep_research` classification, and document
both discovery mechanisms accurately.

---

## 4. Detailed step-by-step plan (small, verifiable steps)

Each step ends with an explicit validation action.

### Phase 0 — Setup & safety
- **0.1** Create a feature branch `feature/plugin-system` (no commits without
  explicit approval).
- **0.2** Ensure dev/test deps are available. The active `.venv` currently lacks
  `pytest` and `fastapi`. **Permission needed** to either:
  - (a) `pip install -e ".[dev]"` into `.venv` (preferred — enables full tests), or
  - (b) proceed with import-only smoke validation via the CLI deps already present.
  - *Validation:* `python -c "import pytest, fastapi"` (option a) or documented
    fallback (option b).

### Phase 1 — Feature B: manifest model
- **1.1** Create `deeptutor/plugins/__init__.py` (package marker, exports).
- **1.2** Create `deeptutor/plugins/manifest.py` with a `PluginManifest` dataclass:
  fields `name`, `version`, `type` (`playground`|`capability`|`tool`),
  `description`, `stages`, `author`, `entry`, plus the source `path`.
  Add `PluginManifest.from_yaml(path) -> PluginManifest` with field validation
  and clear `ValueError` messages.
  - *Validation:* `python -c "from deeptutor.plugins.manifest import PluginManifest"`
    and a quick round-trip parse of an inline YAML string.

### Phase 2 — Feature A: loader
- **2.1** Create `deeptutor/plugins/loader.py` exposing the exact contract the
  registry expects:
  - `discover_plugins() -> list[PluginManifest]` — scans
    `deeptutor/plugins/*/manifest.yaml` (directory discovery) and, optionally,
    `importlib.metadata.entry_points(group="deeptutor.plugins")` (installed
    packages). Skips the loader's own internal modules.
  - `load_plugin_capability(manifest) -> BaseCapability | None` — dynamically
    imports the manifest's `entry` module and returns an instantiated
    `BaseCapability` subclass.
  - `load_plugin_tool(manifest) -> BaseTool | None` — companion for `tool.py`
    entries (so `manifest.entry.endswith("tool.py")` path is meaningful).
  - *Validation:* `python -c "from deeptutor.plugins.loader import discover_plugins, load_plugin_capability; print(discover_plugins())"`
    returns `[]` cleanly when no plugins are present (no exceptions).

- **2.2** Wire tool-plugins into `ToolRegistry`. Currently
  `tool_registry.load_builtins()` only loads builtins. Add a `load_plugins()`
  method (mirroring `CapabilityRegistry.load_plugins()`) and call it in
  `get_tool_registry()`. This must degrade gracefully if the loader is absent.
  - *Validation:* registry tests + import smoke test.

### Phase 3 — Feature C: example plugin + tests
- **3.1** Create `deeptutor/plugins/hello_world/manifest.yaml` and
  `deeptutor/plugins/hello_world/capability.py` (a minimal `BaseCapability` that
  emits one stage + a result), matching the AGENTS.md minimal example.
  - *Validation:* `deeptutor plugin list` (or registry call) shows `hello_world`;
    `deeptutor run hello_world "hi"` (import-level if server deps absent).
- **3.2** Add `tests/plugins/test_loader.py`:
  - discovery returns the example manifest,
  - `load_plugin_capability` returns a `BaseCapability`,
  - invalid manifest raises/owarns as designed,
  - `CapabilityRegistry` picks up the plugin,
  - `discover_plugins()` is empty-safe.
  - *Validation:* `pytest tests/plugins -q` (Phase 0 option a) — must pass.

### Phase 4 — Feature D: CLI scaffold
- **4.1** Extend `deeptutor_cli/plugin.py` with `new <name>` that writes a
  `manifest.yaml` + `capability.py` skeleton into `deeptutor/plugins/<name>/`
  (refuse to overwrite existing).
- **4.2** Add discovered plugins to `plugin list` output (currently only shows
  tools + capabilities).
  - *Validation:* `deeptutor plugin new demo_plugin` creates files; `deeptutor
    plugin list` shows them; re-running `new` on an existing name errors safely.

### Phase 5 — Feature E: docs
- **5.1** Update `AGENTS.md`: correct capability list (6), reclassify
  `deep_research` as built-in, document directory + entry_point discovery, and
  point to the example plugin.
  - *Validation:* `getDiagnostics` on AGENTS.md (markdown) + manual re-read.

### Phase 6 — Final validation
- **6.1** Run the full relevant test subset:
  `pytest tests/plugins tests/runtime -q` (and broader `tests/` if env allows).
- **6.2** Import-smoke the three consumers:
  `capability_registry`, `tool_registry`, `plugins_api` discovery all return
  without error and include the example plugin.
- **6.3** Confirm no regression in existing capability/tool listing.
- **6.4** Clean up any temp files. Summarize results.

---

## 5. Risk & reversibility

- **Low risk overall.** All changes are additive: a new package plus
  graceful-degradation wiring. Existing consumers already guard the imports.
- **No production/infra/credential impact.** No network or destructive ops.
- **Reversible:** confined to a feature branch; new files can be deleted, and the
  one-line registry/tool-registry wiring reverted.
- **Dependency install** (`.[dev]`) is the only medium-risk step — it modifies the
  local `.venv` only. Requires approval (Phase 0.2).

---

## 6. Permissions requested before execution

1. **Create a feature branch** `feature/plugin-system`.
2. **Install dev/test dependencies** into the existing `.venv`
   (`pip install -e ".[dev]"`) so the full test suite can run. If declined, I will
   fall back to import-level smoke validation using the already-installed CLI deps.
3. **Add new files** under `deeptutor/plugins/`, `tests/plugins/`, and a small
   edit to `deeptutor_cli/plugin.py`, `tool_registry.py`, and `AGENTS.md`.

No commits will be made unless you explicitly ask.

---

## 7. Out of scope (future)

- Plugin code sandboxing / capability permissioning.
- Versioned config migration framework (`config/schema.py:migrate_config` stub).
- Local-provider `<think>` tag parsing for non-SSE JSON streams.
- Splitting `tools/builtin/__init__.py` into per-tool modules.
