"""
Hello World Capability
=======================

A minimal reference plugin demonstrating the directory-based plugin contract.
It emits a two-stage pipeline (``greeting`` -> ``responding``) and a final
structured result, mirroring how built-in capabilities stream events.
"""

from __future__ import annotations

from deeptutor.core.capability_protocol import BaseCapability, CapabilityManifest
from deeptutor.core.context import UnifiedContext
from deeptutor.core.stream_bus import StreamBus


class HelloWorldCapability(BaseCapability):
    manifest = CapabilityManifest(
        name="hello_world",
        description="Reference example plugin — greets the user across two stages.",
        stages=["greeting", "responding"],
        cli_aliases=["hello", "hi"],
    )

    async def run(self, context: UnifiedContext, stream: StreamBus) -> None:
        async with stream.stage("greeting", source=self.name):
            await stream.thinking(
                "Preparing a friendly greeting...",
                source=self.name,
                stage="greeting",
            )

        message = (context.user_message or "").strip() or "there"
        response = f"Hello, {message}! This greeting comes from the hello_world plugin."

        async with stream.stage("responding", source=self.name):
            await stream.content(response, source=self.name, stage="responding")

        await stream.result({"response": response}, source=self.name)
