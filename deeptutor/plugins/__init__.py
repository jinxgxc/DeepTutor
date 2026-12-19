"""
DeepTutor Plugins
=================

Directory-based and entry-point-based plugin discovery for *playground*
plugins — extended capabilities and tools authored outside the built-in set.

A directory plugin lives under ``deeptutor/plugins/<name>/`` and contains:

- ``manifest.yaml`` — name, version, type, description, stages.
- ``capability.py`` — a class extending ``BaseCapability`` (for
  ``type: playground`` / ``capability``), **or**
- ``tool.py`` — a class extending ``BaseTool`` (for ``type: tool``).

Third-party packages may also register plugins via the
``deeptutor.plugins`` entry-point group (see :func:`loader.discover_plugins`).

The public discovery contract consumed by the runtime registries lives in
:mod:`deeptutor.plugins.loader`.
"""

from __future__ import annotations

from deeptutor.plugins.manifest import PluginManifest

__all__ = ["PluginManifest"]
