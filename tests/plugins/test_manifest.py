"""Tests for the PluginManifest model and YAML loading/validation."""

from __future__ import annotations

from pathlib import Path

import pytest

from deeptutor.plugins.manifest import (
    DEFAULT_CAPABILITY_ENTRY,
    DEFAULT_TOOL_ENTRY,
    PluginManifest,
)


class TestPluginManifestFromDict:
    def test_parses_valid_manifest(self) -> None:
        m = PluginManifest.from_dict(
            {
                "name": "demo",
                "version": "1.2.0",
                "type": "playground",
                "description": "A demo",
                "stages": ["a", "b"],
                "author": "me",
            },
            path="/tmp/demo",
        )
        assert m.name == "demo"
        assert m.version == "1.2.0"
        assert m.type == "playground"
        assert m.stages == ["a", "b"]
        assert m.author == "me"
        assert m.path == "/tmp/demo"
        assert m.is_tool is False
        assert m.module_path == "deeptutor.plugins.demo.capability"

    def test_missing_name_raises(self) -> None:
        with pytest.raises(ValueError, match="name"):
            PluginManifest.from_dict({"type": "tool"})

    def test_invalid_type_raises(self) -> None:
        with pytest.raises(ValueError, match="invalid type"):
            PluginManifest.from_dict({"name": "x", "type": "bogus"})

    def test_non_list_stages_raises(self) -> None:
        with pytest.raises(ValueError, match="stages"):
            PluginManifest.from_dict({"name": "x", "stages": "not-a-list"})

    def test_non_mapping_raises(self) -> None:
        with pytest.raises(ValueError, match="mapping"):
            PluginManifest.from_dict(["not", "a", "dict"])  # type: ignore[arg-type]

    def test_tool_type_defaults_entry_and_is_tool(self) -> None:
        m = PluginManifest.from_dict({"name": "mytool", "type": "tool"})
        assert m.entry == DEFAULT_TOOL_ENTRY
        assert m.is_tool is True
        assert m.module_path == "deeptutor.plugins.mytool.tool"

    def test_capability_type_defaults_entry(self) -> None:
        m = PluginManifest.from_dict({"name": "cap", "type": "capability"})
        assert m.entry == DEFAULT_CAPABILITY_ENTRY
        assert m.is_tool is False

    def test_explicit_tool_entry_marks_is_tool(self) -> None:
        m = PluginManifest.from_dict({"name": "x", "type": "playground", "entry": "tool.py"})
        assert m.is_tool is True

    def test_defaults_applied(self) -> None:
        m = PluginManifest.from_dict({"name": "minimal"})
        assert m.version == "0.1.0"
        assert m.type == "playground"
        assert m.stages == []
        assert m.entry == DEFAULT_CAPABILITY_ENTRY


class TestPluginManifestFromYaml:
    def test_loads_from_yaml_file(self, tmp_path: Path) -> None:
        manifest_file = tmp_path / "manifest.yaml"
        manifest_file.write_text(
            "name: filedemo\nversion: 2.0.0\ntype: playground\nstages: [s1]\n",
            encoding="utf-8",
        )
        m = PluginManifest.from_yaml(manifest_file)
        assert m.name == "filedemo"
        assert m.version == "2.0.0"
        assert m.stages == ["s1"]
        # path points at the containing directory
        assert m.path == str(tmp_path)

    def test_missing_file_raises(self, tmp_path: Path) -> None:
        with pytest.raises(FileNotFoundError):
            PluginManifest.from_yaml(tmp_path / "nope.yaml")

    def test_invalid_yaml_raises(self, tmp_path: Path) -> None:
        manifest_file = tmp_path / "manifest.yaml"
        manifest_file.write_text("name: [unclosed\n", encoding="utf-8")
        with pytest.raises(ValueError, match="Invalid YAML"):
            PluginManifest.from_yaml(manifest_file)

    def test_to_dict_round_trip(self) -> None:
        m = PluginManifest.from_dict({"name": "rt", "stages": ["x"]})
        d = m.to_dict()
        assert d["name"] == "rt"
        assert d["stages"] == ["x"]
        assert set(d) >= {"name", "version", "type", "description", "stages", "author", "entry"}
