import WorkspaceSidebar from "@/components/sidebar/WorkspaceSidebar";
import { CommandPaletteProvider } from "@/context/CommandPaletteContext";
import { RouteTitle } from "@/components/common/RouteTitle";
import { UnifiedChatProvider } from "@/context/UnifiedChatContext";

export default function WorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <UnifiedChatProvider>
      <CommandPaletteProvider>
        <RouteTitle />
        <div className="flex h-screen overflow-hidden">
          <WorkspaceSidebar />
          <main className="flex-1 overflow-hidden bg-[var(--background)]">
            {children}
          </main>
        </div>
      </CommandPaletteProvider>
    </UnifiedChatProvider>
  );
}
