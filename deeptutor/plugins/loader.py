"""
Plugin Loader
=============

Discovery and loading for directory-based and entry-point-based plugins.

Public contract (consumed by the runtime registries — do not break):

- ``discover_plugins() -> list[PluginManifest]``
- ``load_plugin_capability(manifest) -> BaseCapability | None``
- ``load_plugin_tool(manifest) -> BaseTool | None``

Directory discovery scans ``deeptutor/plugins/<name>/manifest.yaml``.
Entry-point discovery reads the ``deeptutor.plugins`` group, where each entry
point loads to a ``PluginManifest`` (or a dict convertible to one).
"""

from __future__ import annotations

import importlib
import logging
from pathlib import Path

from deeptutor.core.capability_protocol import BaseCapability
from deeptutor.core.tool_protocol import BaseTool
from deeptutor.plugins.manifest import PluginManifest

logger = logging.getLogger(__name__)

# Package-internal modules that are never plugin directories.
_INTERNAL_NAMES = frozenset({"__pycache__"})
_PLUGINS_ROOT = Path(__file__).resolve().parent


def _discover_directory_plugins() -> list[PluginManifest]:
    """Scan ``deeptutor/plugins/*/manifest.yaml`` for directory plugins."""
    manifests: list[PluginManifest] = []
    for entry in sorted(_PLUGINS_ROOT.iterdir()):
        if not entry.is_dir() or entry.name in _INTERNAL_NAMES:
            continue
        manifest_file = entry / "manifest.yaml"
        if not manifest_file.is_file():
            continue
        try:
            manifests.append(PluginManifest.from_yaml(manifest_file))
        except Exception:
            logger.warning("Skipping plugin in %s: invalid manifest.", entry, exc_info=True)
    return manifests


def _discover_entry_point_plugins() -> list[PluginManifest]:
    """Discover plugins registered by installed packages via entry points.

    Each entry point in the ``deeptutor.plugins`` group should load to a
    ``PluginManifest`` instance or a dict convertible to one.
    """
    manifests: list[PluginManifest] = []
    try:
        from importlib.metadata import entry_points

        eps = entry_points(group="deeptutor.plugins")
    except Exception:
        logger.debug("Entry-point plugin discovery unavailable.", exc_info=True)
        return manifests

    for ep in eps:
        try:
            obj = ep.load()
            value = obj() if callable(obj) else obj
            if isinstance(value, PluginManifest):
                manifests.append(value)
            elif isinstance(value, dict):
                manifests.append(PluginManifest.from_dict(value))
            else:
                logger.warning("Entry-point plugin '%s' did not yield a PluginManifest.", ep.name)
        except Exception:
            logger.warning("Failed to load entry-point plugin '%s'.", ep.name, exc_info=True)
    return manifests


def discover_plugins() -> list[PluginManifest]:
    """Return all discovered plugin manifests (directory + entry points).

    Directory plugins take priority; an entry-point plugin cannot shadow a
    directory plugin with the same name.
    """
    by_name: dict[str, PluginManifest] = {}
    for manifest in _discover_directory_plugins():
        by_name.setdefault(manifest.name, manifest)
    for manifest in _discover_entry_point_plugins():
        if manifest.name in by_name:
            logger.debug(
                "Entry-point plugin '%s' shadowed by a directory plugin; ignoring.",
                manifest.name,
            )
            continue
        by_name[manifest.name] = manifest
    return list(by_name.values())


def _import_entry_module(manifest: PluginManifest):
    """Import the manifest's entry module, returning the module object."""
    return importlib.import_module(manifest.module_path)


def _first_subclass(module, base: type) -> type | None:
    """Return the first concrete ``base`` subclass defined in *module*."""
    for attr in vars(module).values():
        if (
            isinstance(attr, type)
            and issubclass(attr, base)
            and attr is not base
            and attr.__module__ == module.__name__
        ):
            return attr
    return None


def load_plugin_capability(manifest: PluginManifest) -> BaseCapability | None:
    """Instantiate and return the capability defined by *manifest*.

    Returns ``None`` for tool-type plugins or when no capability class is found.
    """
    if manifest.is_tool:
        return None
    try:
        module = _import_entry_module(manifest)
    except Exception:
        logger.warning(
            "Failed to import capability module for plugin '%s'.",
            manifest.name,
            exc_info=True,
        )
        return None

    cls = _first_subclass(module, BaseCapability)
    if cls is None:
        logger.warning("Plugin '%s' entry module has no BaseCapability subclass.", manifest.name)
        return None
    try:
        return cls()  # type: ignore[abstract]
    except Exception:
        logger.warning("Failed to instantiate capability for '%s'.", manifest.name, exc_info=True)
        return None


def load_plugin_tool(manifest: PluginManifest) -> BaseTool | None:
    """Instantiate and return the tool defined by *manifest*.

    Returns ``None`` for capability-type plugins or when no tool class is found.
    """
    if not manifest.is_tool:
        return None
    try:
        module = _import_entry_module(manifest)
    except Exception:
        logger.warning(
            "Failed to import tool module for plugin '%s'.", manifest.name, exc_info=True
        )
        return None

    cls = _first_subclass(module, BaseTool)
    if cls is None:
        logger.warning("Plugin '%s' entry module has no BaseTool subclass.", manifest.name)
        return None
    try:
        return cls()  # type: ignore[abstract]
    except Exception:
        logger.warning("Failed to instantiate tool for '%s'.", manifest.name, exc_info=True)
        return None
