"""
Interactive REPL prompt
=======================

Wraps :mod:`prompt_toolkit` to give the ``deeptutor chat`` REPL persistent
history, slash-command autocompletion, auto-suggestion, and multi-line input.

The single most important property of this module is **safe degradation**: when
stdin is not an interactive TTY (pipes, CI, ``typer.testing.CliRunner``), the
prompt falls back to a plain ``input()`` read so non-interactive usage and the
existing test-suite keep working unchanged.
"""

from __future__ import annotations

from dataclasses import dataclass, field
import re
import sys
from typing import Callable, Iterable

# prompt_toolkit is a declared core dependency. Import defensively anyway so a
# broken install degrades to the plain fallback instead of crashing the CLI.
try:
    from prompt_toolkit import PromptSession
    from prompt_toolkit.auto_suggest import AutoSuggestFromHistory
    from prompt_toolkit.completion import Completer, Completion
    from prompt_toolkit.formatted_text import ANSI
    from prompt_toolkit.history import FileHistory, InMemoryHistory

    _PTK_AVAILABLE = True
except Exception:  # pragma: no cover - exercised only on broken installs
    PromptSession = None  # type: ignore[assignment]
    AutoSuggestFromHistory = None  # type: ignore[assignment]
    Completer = object  # type: ignore[assignment,misc]
    Completion = None  # type: ignore[assignment]
    ANSI = None  # type: ignore[assignment]
    FileHistory = None  # type: ignore[assignment]
    InMemoryHistory = None  # type: ignore[assignment]
    _PTK_AVAILABLE = False


# Markup used in the Rich-style prompt string; stripped for the plain fallback.
_RICH_MARKUP_RE = re.compile(r"\[/?[^\]]*\]")


def strip_rich_markup(text: str) -> str:
    """Remove Rich console markup tags (e.g. ``[bold green]``) from *text*."""
    return _RICH_MARKUP_RE.sub("", text)


@dataclass
class CommandSpec:
    """Describes one slash-command for help text and completion.

    Attributes:
        name: The command including the leading slash (e.g. ``/tool``).
        description: One-line human description.
        arg_providers: Ordered list of callables, one per positional argument
            slot. Each returns the candidate completions for that slot. A
            provider may return literal strings or dynamic values (e.g. live
            tool names). Slots beyond the list length offer no completion.
    """

    name: str
    description: str
    arg_providers: list[Callable[[], Iterable[str]]] = field(default_factory=list)


def _static(*values: str) -> Callable[[], list[str]]:
    """Return an arg-provider that always offers the given literal *values*."""

    def _provider() -> list[str]:
        return list(values)

    return _provider


if _PTK_AVAILABLE:

    class SlashCommandCompleter(Completer):
        """Completes slash-command names and their positional arguments.

        Only activates when the current line starts with ``/``. Plain chat
        messages receive no completion (auto-suggest still applies).
        """

        def __init__(self, commands: list[CommandSpec]) -> None:
            self._by_name = {cmd.name: cmd for cmd in commands}
            self._names = sorted(self._by_name)

        def get_completions(self, document, complete_event):  # noqa: ANN001
            text = document.text_before_cursor
            if not text.startswith("/"):
                return

            # ``parts`` excludes a trailing space; ``trailing_space`` tells us
            # whether the user has moved on to the next argument slot.
            trailing_space = text.endswith(" ")
            parts = text.split()

            # Completing the command name itself (first token, no space yet).
            if len(parts) <= 1 and not trailing_space:
                prefix = parts[0] if parts else "/"
                for name in self._names:
                    if name.startswith(prefix):
                        cmd = self._by_name[name]
                        yield Completion(
                            name,
                            start_position=-len(prefix),
                            display_meta=cmd.description,
                        )
                return

            # Completing an argument of a known command.
            command = parts[0]
            spec = self._by_name.get(command)
            if spec is None or not spec.arg_providers:
                return

            # Which argument slot are we on? Number of args already typed,
            # accounting for whether the current one is still being typed.
            typed_args = parts[1:]
            if trailing_space:
                slot_index = len(typed_args)
                word_prefix = ""
            else:
                slot_index = len(typed_args) - 1
                word_prefix = typed_args[-1] if typed_args else ""

            if slot_index < 0 or slot_index >= len(spec.arg_providers):
                return

            try:
                candidates = list(spec.arg_providers[slot_index]())
            except Exception:
                candidates = []

            for candidate in candidates:
                if candidate.startswith(word_prefix):
                    yield Completion(candidate, start_position=-len(word_prefix))

else:  # pragma: no cover - broken-install fallback

    class SlashCommandCompleter:  # type: ignore[no-redef]
        def __init__(self, commands: list[CommandSpec]) -> None:
            self._commands = commands


class ReplPrompt:
    """Interactive prompt with history + completion, and a plain fallback.

    Args:
        commands: Slash-command specs used to build the completer.
        history_path: Path to a persistent history file. ``None`` disables
            persistence (in-memory history only).
        force_plain: When True, always use the plain fallback (used by tests).
    """

    def __init__(
        self,
        commands: list[CommandSpec] | None = None,
        *,
        history_path: str | None = None,
        force_plain: bool = False,
    ) -> None:
        self._commands = commands or []
        self._session = None
        self._interactive = _PTK_AVAILABLE and not force_plain and self._stdin_is_tty()
        if self._interactive:
            self._session = self._build_session(history_path)

    @staticmethod
    def _stdin_is_tty() -> bool:
        try:
            return bool(sys.stdin) and sys.stdin.isatty()
        except Exception:
            return False

    def _build_session(self, history_path: str | None):
        history = None
        if history_path:
            try:
                from pathlib import Path

                Path(history_path).parent.mkdir(parents=True, exist_ok=True)
                history = FileHistory(history_path)
            except Exception:
                # Fall back to ephemeral history if the file can't be created.
                history = InMemoryHistory()
        else:
            history = InMemoryHistory()

        try:
            return PromptSession(
                history=history,
                completer=SlashCommandCompleter(self._commands),
                auto_suggest=AutoSuggestFromHistory(),
                complete_while_typing=True,
            )
        except Exception:
            # Any construction failure → plain fallback.
            self._interactive = False
            return None

    @property
    def interactive(self) -> bool:
        """True when the rich prompt_toolkit session is active."""
        return self._interactive and self._session is not None

    def read(self, prompt_text: str, *, multiline: bool = False) -> str:
        """Read one line (or block) of input.

        Raises ``EOFError`` / ``KeyboardInterrupt`` exactly like ``input()`` so
        the REPL loop's existing exit handling continues to work.
        """
        if self.interactive:
            message = ANSI(self._to_ansi(prompt_text))
            return self._session.prompt(
                message,
                multiline=multiline,
                prompt_continuation=self._continuation if multiline else None,
            )
        return self._plain_read(prompt_text)

    @staticmethod
    def _continuation(width: int, line_number: int, is_soft_wrap: bool):  # noqa: ANN001, ANN205
        # Show a dim ellipsis gutter for continuation lines in multi-line mode.
        return "." * max(width - 1, 0) + " "

    @staticmethod
    def _to_ansi(prompt_text: str) -> str:
        """Render a Rich-markup prompt to an ANSI string for prompt_toolkit.

        Falls back to a plain (markup-stripped) string if Rich rendering fails.
        """
        try:
            import io

            from rich.console import Console

            buffer = io.StringIO()
            tmp = Console(file=buffer, force_terminal=True, color_system="standard")
            tmp.print(prompt_text, end="")
            return buffer.getvalue()
        except Exception:
            return strip_rich_markup(prompt_text)

    @staticmethod
    def _plain_read(prompt_text: str) -> str:
        plain = strip_rich_markup(prompt_text)
        return input(plain)


def suggest_command(unknown: str, commands: Iterable[str]) -> str | None:
    """Return the closest matching command name to *unknown*, or None.

    Uses difflib for a lightweight "did you mean" hint on mistyped commands.
    """
    import difflib

    matches = difflib.get_close_matches(unknown, list(commands), n=1, cutoff=0.5)
    return matches[0] if matches else None
