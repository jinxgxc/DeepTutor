"""
Plugin Manifest
===============

Typed manifest model for directory-based plugins plus a validating
``from_yaml`` loader.

The field set is intentionally a superset of what the existing consumers read:

- ``deeptutor.runtime.registry.capability_registry`` reads ``.name`` and
  ``.entry`` (``manifest.entry.endswith("tool.py")``).
- ``deeptutor.api.routers.plugins_api`` reads ``.name``, ``.type``,
  ``.description``, ``.stages``, ``.version``, ``.author``.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

# Recognised plugin types. ``playground`` and ``capability`` both resolve to a
# BaseCapability; ``tool`` resolves to a BaseTool.
VALID_TYPES: frozenset[str] = frozenset({"playground", "capability", "tool"})

# Default entry module file names by resolved kind.
DEFAULT_CAPABILITY_ENTRY = "capability.py"
DEFAULT_TOOL_ENTRY = "tool.py"


@dataclass
class PluginManifest:
    """Static metadata describing a single plugin."""

    name: str
    version: str = "0.1.0"
    type: str = "playground"
    description: str = ""
    stages: list[str] = field(default_factory=list)
    author: str = ""
    # Entry module file name relative to the plugin directory
    # (e.g. "capability.py" or "tool.py").
    entry: str = DEFAULT_CAPABILITY_ENTRY
    # Absolute path to the plugin directory (populated during discovery).
    path: str = ""

    @property
    def is_tool(self) -> bool:
        """True when this plugin contributes a Level-1 tool."""
        return self.type == "tool" or self.entry.endswith(DEFAULT_TOOL_ENTRY)

    @property
    def module_path(self) -> str:
        """Dotted module path for the plugin's entry module.

        Resolves directory plugins under ``deeptutor.plugins`` to a dotted
        path, e.g. ``deeptutor/plugins/hello_world/capability.py`` ->
        ``deeptutor.plugins.hello_world.capability``.
        """
        stem = Path(self.entry).stem
        return f"deeptutor.plugins.{self.name}.{stem}"

    @classmethod
    def from_dict(cls, data: dict[str, Any], *, path: str = "") -> PluginManifest:
        """Build and validate a manifest from a plain dict."""
        if not isinstance(data, dict):
            raise ValueError("Plugin manifest must be a mapping (YAML object).")

        name = str(data.get("name") or "").strip()
        if not name:
            raise ValueError("Plugin manifest is missing a non-empty 'name'.")

        plugin_type = str(data.get("type") or "playground").strip().lower()
        if plugin_type not in VALID_TYPES:
            raise ValueError(
                f"Plugin '{name}' has invalid type {plugin_type!r}; "
                f"expected one of {sorted(VALID_TYPES)}."
            )

        stages_raw = data.get("stages") or []
        if not isinstance(stages_raw, (list, tuple)):
            raise ValueError(f"Plugin '{name}' field 'stages' must be a list.")
        stages = [str(s) for s in stages_raw]

        # Default the entry by type unless explicitly provided.
        default_entry = DEFAULT_TOOL_ENTRY if plugin_type == "tool" else DEFAULT_CAPABILITY_ENTRY
        entry = str(data.get("entry") or default_entry).strip()

        return cls(
            name=name,
            version=str(data.get("version") or "0.1.0").strip(),
            type=plugin_type,
            description=str(data.get("description") or "").strip(),
            stages=stages,
            author=str(data.get("author") or "").strip(),
            entry=entry,
            path=path,
        )

    @classmethod
    def from_yaml(cls, manifest_path: str | Path) -> PluginManifest:
        """Load and validate a manifest from a ``manifest.yaml`` file."""
        manifest_path = Path(manifest_path)
        if not manifest_path.is_file():
            raise FileNotFoundError(f"Plugin manifest not found: {manifest_path}")

        try:
            with manifest_path.open("r", encoding="utf-8") as fh:
                data = yaml.safe_load(fh) or {}
        except yaml.YAMLError as exc:
            raise ValueError(f"Invalid YAML in {manifest_path}: {exc}") from exc

        return cls.from_dict(data, path=str(manifest_path.parent))

    def to_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "version": self.version,
            "type": self.type,
            "description": self.description,
            "stages": list(self.stages),
            "author": self.author,
            "entry": self.entry,
            "path": self.path,
        }
