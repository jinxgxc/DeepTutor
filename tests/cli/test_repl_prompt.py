"""Tests for the interactive REPL prompt module and chat command logic."""

from __future__ import annotations

import io

import pytest

from deeptutor_cli.repl_prompt import (
    CommandSpec,
    ReplPrompt,
    SlashCommandCompleter,
    _static,
    strip_rich_markup,
    suggest_command,
)

prompt_toolkit = pytest.importorskip("prompt_toolkit")
from prompt_toolkit.document import Document  # noqa: E402


def _sample_commands() -> list[CommandSpec]:
    return [
        CommandSpec("/help", "Show help."),
        CommandSpec("/cap", "Set capability.", [lambda: ["chat", "deep_solve"]]),
        CommandSpec(
            "/tool", "Toggle a tool.", [_static("on", "off"), lambda: ["rag", "web_search"]]
        ),
        CommandSpec("/regenerate", "Re-run last."),
        CommandSpec("/refs", "Show refs."),
    ]


def _complete(completer: SlashCommandCompleter, text: str) -> list[str]:
    doc = Document(text, len(text))
    return [c.text for c in completer.get_completions(doc, None)]


class TestStripRichMarkup:
    def test_removes_tags(self) -> None:
        assert strip_rich_markup("[bold green]You>[/] ") == "You> "

    def test_no_tags_unchanged(self) -> None:
        assert strip_rich_markup("plain text") == "plain text"


class TestSlashCommandCompleter:
    def test_completes_all_commands_on_slash(self) -> None:
        c = SlashCommandCompleter(_sample_commands())
        results = _complete(c, "/")
        assert "/help" in results
        assert "/cap" in results
        assert "/tool" in results

    def test_prefix_filters_commands(self) -> None:
        c = SlashCommandCompleter(_sample_commands())
        assert _complete(c, "/re") == ["/refs", "/regenerate"] or set(_complete(c, "/re")) == {
            "/refs",
            "/regenerate",
        }

    def test_completes_first_arg_literals(self) -> None:
        c = SlashCommandCompleter(_sample_commands())
        assert _complete(c, "/tool ") == ["on", "off"]

    def test_completes_second_arg_from_provider(self) -> None:
        c = SlashCommandCompleter(_sample_commands())
        assert _complete(c, "/tool on ") == ["rag", "web_search"]

    def test_completes_arg_with_prefix(self) -> None:
        c = SlashCommandCompleter(_sample_commands())
        assert _complete(c, "/tool on r") == ["rag"]

    def test_completes_capability_names(self) -> None:
        c = SlashCommandCompleter(_sample_commands())
        assert _complete(c, "/cap ") == ["chat", "deep_solve"]

    def test_no_completion_for_plain_message(self) -> None:
        c = SlashCommandCompleter(_sample_commands())
        assert _complete(c, "hello world") == []

    def test_unknown_command_offers_no_args(self) -> None:
        c = SlashCommandCompleter(_sample_commands())
        assert _complete(c, "/nope ") == []

    def test_arg_provider_failure_is_swallowed(self) -> None:
        def _boom() -> list[str]:
            raise RuntimeError("registry down")

        c = SlashCommandCompleter([CommandSpec("/x", "x", [_boom])])
        assert _complete(c, "/x ") == []


class TestSuggestCommand:
    def test_suggests_close_match(self) -> None:
        names = ["/cap", "/help", "/regenerate", "/refs"]
        assert suggest_command("/recap", names) == "/cap"

    def test_returns_none_for_far_match(self) -> None:
        names = ["/cap", "/help"]
        assert suggest_command("/zzzzz", names) is None


class TestReplPromptFallback:
    def test_force_plain_is_not_interactive(self) -> None:
        rp = ReplPrompt(_sample_commands(), force_plain=True)
        assert rp.interactive is False

    def test_plain_read_returns_input(self, monkeypatch) -> None:
        monkeypatch.setattr("sys.stdin", io.StringIO("hello\n"))
        rp = ReplPrompt(force_plain=True)
        # input() reads from the patched stdin
        monkeypatch.setattr("builtins.input", lambda prompt="": "hello")
        assert rp.read("[bold green]You>[/] ") == "hello"

    def test_plain_read_raises_eof(self, monkeypatch) -> None:
        def _raise(prompt=""):  # noqa: ANN001
            raise EOFError

        monkeypatch.setattr("builtins.input", _raise)
        rp = ReplPrompt(force_plain=True)
        with pytest.raises(EOFError):
            rp.read("You> ")


class TestChatCommandLogic:
    def test_multiline_toggle(self) -> None:
        from deeptutor_cli.chat import ChatState, _apply_command

        st = ChatState()
        assert st.multiline is False
        assert _apply_command("/multiline on", st) is True
        assert st.multiline is True
        assert _apply_command("/multiline off", st) is True
        assert st.multiline is False

    def test_help_returns_true(self) -> None:
        from deeptutor_cli.chat import ChatState, _apply_command

        assert _apply_command("/help", ChatState()) is True

    def test_quit_returns_false(self) -> None:
        from deeptutor_cli.chat import ChatState, _apply_command

        assert _apply_command("/quit", ChatState()) is False

    def test_unknown_command_returns_true(self) -> None:
        from deeptutor_cli.chat import ChatState, _apply_command

        # Should not raise and should keep the loop alive.
        assert _apply_command("/totallybogus", ChatState()) is True

    def test_command_specs_cover_known_commands(self) -> None:
        from deeptutor_cli.chat import COMMAND_SPECS

        names = {s.name for s in COMMAND_SPECS}
        assert {"/help", "/quit", "/tool", "/cap", "/multiline", "/regenerate"} <= names
