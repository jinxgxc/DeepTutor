"""Tests for plugin discovery and loading."""

from __future__ import annotations

import pytest

from deeptutor.core.capability_protocol import BaseCapability
from deeptutor.plugins import loader
from deeptutor.plugins.manifest import PluginManifest


class TestDiscovery:
    def test_discovers_hello_world_example(self) -> None:
        names = {m.name for m in loader.discover_plugins()}
        assert "hello_world" in names

    def test_discover_returns_manifest_instances(self) -> None:
        manifests = loader.discover_plugins()
        assert all(isinstance(m, PluginManifest) for m in manifests)

    def test_directory_plugin_takes_priority_over_entry_point(self, monkeypatch) -> None:
        dir_manifest = PluginManifest.from_dict({"name": "dup", "type": "playground"})
        ep_manifest = PluginManifest.from_dict({"name": "dup", "type": "tool"})
        monkeypatch.setattr(loader, "_discover_directory_plugins", lambda: [dir_manifest])
        monkeypatch.setattr(loader, "_discover_entry_point_plugins", lambda: [ep_manifest])
        result = {m.name: m for m in loader.discover_plugins()}
        assert result["dup"].type == "playground"

    def test_empty_safe_when_no_sources(self, monkeypatch) -> None:
        monkeypatch.setattr(loader, "_discover_directory_plugins", lambda: [])
        monkeypatch.setattr(loader, "_discover_entry_point_plugins", lambda: [])
        assert loader.discover_plugins() == []


class TestLoadCapability:
    def test_loads_hello_world_capability(self) -> None:
        hw = next(m for m in loader.discover_plugins() if m.name == "hello_world")
        cap = loader.load_plugin_capability(hw)
        assert isinstance(cap, BaseCapability)
        assert cap.name == "hello_world"
        assert cap.stages == ["greeting", "responding"]

    def test_returns_none_for_tool_manifest(self) -> None:
        tool_manifest = PluginManifest.from_dict({"name": "x", "type": "tool"})
        assert loader.load_plugin_capability(tool_manifest) is None

    def test_returns_none_on_import_failure(self) -> None:
        bad = PluginManifest.from_dict({"name": "does_not_exist_xyz", "type": "playground"})
        assert loader.load_plugin_capability(bad) is None


class TestLoadTool:
    def test_returns_none_for_capability_manifest(self) -> None:
        cap_manifest = PluginManifest.from_dict({"name": "x", "type": "playground"})
        assert loader.load_plugin_tool(cap_manifest) is None

    def test_returns_none_on_import_failure(self) -> None:
        bad = PluginManifest.from_dict({"name": "does_not_exist_xyz", "type": "tool"})
        assert loader.load_plugin_tool(bad) is None


class TestRegistryIntegration:
    def test_capability_registry_registers_plugin(self) -> None:
        from deeptutor.runtime.registry.capability_registry import CapabilityRegistry

        reg = CapabilityRegistry()
        reg.load_builtins()
        reg.load_plugins()
        assert "hello_world" in reg.list_capabilities()

    def test_tool_registry_load_plugins_is_safe(self) -> None:
        from deeptutor.runtime.registry.tool_registry import ToolRegistry

        reg = ToolRegistry()
        reg.load_builtins()
        # Should not raise even though the only example plugin is a capability.
        reg.load_plugins()
        assert "rag" in reg.list_tools()
