"""Tests for CLI progress-spinner helpers and JSON-output cleanliness."""

from __future__ import annotations

import json
import re

from typer.testing import CliRunner

from deeptutor_cli import common
from deeptutor_cli.common import spinner_enabled, status_spinner
from deeptutor_cli.main import app

runner = CliRunner()

_ANSI_RE = re.compile(r"\x1b\[[0-9;]*m")


class TestSpinnerEnabled:
    def test_disabled_for_json(self) -> None:
        assert spinner_enabled("json") is False

    def test_reflects_terminal_for_rich(self, monkeypatch) -> None:
        # Force a non-terminal console: spinner should be disabled.
        monkeypatch.setattr(type(common.console), "is_terminal", property(lambda self: False))
        assert spinner_enabled("rich") is False

    def test_enabled_when_terminal_and_rich(self, monkeypatch) -> None:
        monkeypatch.setattr(type(common.console), "is_terminal", property(lambda self: True))
        assert spinner_enabled("rich") is True


class TestStatusSpinner:
    def test_disabled_spinner_is_silent(self, capsys) -> None:
        with status_spinner("working…", enabled=False):
            pass
        captured = capsys.readouterr()
        # No spinner control sequences emitted when disabled.
        assert captured.out == ""
        assert captured.err == ""

    def test_disabled_spinner_yields_context(self) -> None:
        entered = False
        with status_spinner("working…", enabled=False):
            entered = True
        assert entered is True


class TestJsonOutputCleanliness:
    def test_kb_list_json_is_parseable_after_ansi_strip(self) -> None:
        """The spinner must never inject content into JSON output.

        Rich's ``print_json`` applies syntax highlighting (ANSI), which is
        pre-existing behavior; after stripping ANSI the payload must be valid
        JSON. This guards against the spinner leaking into the JSON stream.
        """
        result = runner.invoke(app, ["kb", "list", "--format", "json"])
        assert result.exit_code == 0, result.output
        cleaned = _ANSI_RE.sub("", result.output).strip()
        parsed = json.loads(cleaned)
        assert isinstance(parsed, list)

    def test_kb_list_json_has_no_spinner_frames(self) -> None:
        """Spinner dot frames must not appear in non-TTY JSON output."""
        result = runner.invoke(app, ["kb", "list", "--format", "json"])
        # Braille spinner frames live in the U+2800 block; none should leak.
        assert not any("\u2800" <= ch <= "\u28ff" for ch in result.output)
