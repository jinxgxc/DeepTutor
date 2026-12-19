"""
CLI Plugin Command
==================

List and inspect registered plugins (tools, capabilities, playground),
and scaffold new directory-based plugins.
"""

from __future__ import annotations

from pathlib import Path

from rich.console import Console
from rich.table import Table
import typer

console = Console()

_MANIFEST_TEMPLATE = """\
name: {name}
version: 0.1.0
type: playground
description: "{name} plugin."
author: ""
stages:
  - responding
entry: capability.py
"""

_CAPABILITY_TEMPLATE = '''\
"""
{class_name} Capability
"""

from __future__ import annotations

from deeptutor.core.capability_protocol import BaseCapability, CapabilityManifest
from deeptutor.core.context import UnifiedContext
from deeptutor.core.stream_bus import StreamBus


class {class_name}(BaseCapability):
    manifest = CapabilityManifest(
        name="{name}",
        description="{name} plugin.",
        stages=["responding"],
    )

    async def run(self, context: UnifiedContext, stream: StreamBus) -> None:
        async with stream.stage("responding", source=self.name):
            await stream.content("Hello from {name}!", source=self.name, stage="responding")
        await stream.result({{"response": "Hello from {name}!"}}, source=self.name)
'''


def _to_class_name(name: str) -> str:
    parts = [p for p in name.replace("-", "_").split("_") if p]
    return "".join(p.capitalize() for p in parts) + "Capability"


def register(app: typer.Typer) -> None:
    @app.command("list")
    def plugin_list() -> None:
        """List all registered tools, capabilities, and discovered plugins."""
        from deeptutor.runtime.registry.capability_registry import get_capability_registry
        from deeptutor.runtime.registry.tool_registry import get_tool_registry

        tr = get_tool_registry()
        cr = get_capability_registry()

        table = Table(title="Registered Plugins")
        table.add_column("Name", style="bold")
        table.add_column("Type")
        table.add_column("Description")

        seen: set[str] = set()
        for defn in tr.get_definitions():
            table.add_row(defn.name, "tool", defn.description[:80])
            seen.add(defn.name)

        for m in cr.get_manifests():
            table.add_row(m["name"], "capability", m["description"][:80])
            seen.add(m["name"])

        try:
            from deeptutor.plugins.loader import discover_plugins

            for manifest in discover_plugins():
                # Skip plugins already shown as an active tool/capability;
                # only surface ones that failed to register (discovery-only).
                if manifest.name in seen:
                    continue
                table.add_row(
                    manifest.name,
                    f"plugin:{manifest.type} (not loaded)",
                    manifest.description[:80],
                )
        except Exception:
            pass

        console.print(table)

    @app.command("new")
    def plugin_new(
        name: str = typer.Argument(..., help="Plugin name (snake_case)."),
    ) -> None:
        """Scaffold a new directory-based plugin under deeptutor/plugins/<name>/."""
        import deeptutor.plugins as plugins_pkg

        normalized = name.strip().replace("-", "_")
        if not normalized.isidentifier():
            console.print(
                f"[red]'{name}' is not a valid plugin name (use snake_case identifiers).[/]"
            )
            raise typer.Exit(code=1)

        plugins_root = Path(plugins_pkg.__file__).resolve().parent
        plugin_dir = plugins_root / normalized
        if plugin_dir.exists():
            console.print(f"[red]Plugin '{normalized}' already exists at {plugin_dir}.[/]")
            raise typer.Exit(code=1)

        plugin_dir.mkdir(parents=True)
        (plugin_dir / "__init__.py").write_text(f'"""{normalized} plugin."""\n', encoding="utf-8")
        (plugin_dir / "manifest.yaml").write_text(
            _MANIFEST_TEMPLATE.format(name=normalized), encoding="utf-8"
        )
        (plugin_dir / "capability.py").write_text(
            _CAPABILITY_TEMPLATE.format(name=normalized, class_name=_to_class_name(normalized)),
            encoding="utf-8",
        )
        console.print(f"[green]Created plugin scaffold at {plugin_dir}[/]")
        console.print(f'Run it with: [bold]deeptutor run {normalized} "hello"[/]')

    @app.command("info")
    def plugin_info(name: str = typer.Argument(..., help="Tool or capability name.")) -> None:
        """Show details of a tool or capability."""
        import json

        from deeptutor.runtime.registry.capability_registry import get_capability_registry
        from deeptutor.runtime.registry.tool_registry import get_tool_registry

        tr = get_tool_registry()
        cr = get_capability_registry()

        tool = tr.get(name)
        if tool:
            defn = tool.get_definition()
            console.print_json(json.dumps(defn.to_openai_schema(), indent=2))
            return

        cap = cr.get(name)
        if cap:
            console.print_json(
                json.dumps(
                    {
                        "name": cap.manifest.name,
                        "description": cap.manifest.description,
                        "stages": cap.manifest.stages,
                        "tools_used": cap.manifest.tools_used,
                        "config_defaults": cap.manifest.config_defaults,
                    },
                    indent=2,
                )
            )
            return

        console.print(f"[red]'{name}' not found.[/]")
        raise typer.Exit(code=1)
