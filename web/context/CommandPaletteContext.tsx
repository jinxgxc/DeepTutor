"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { listSessions, type SessionSummary } from "@/lib/api/session-api";

interface CommandPaletteApi {
  open: () => void;
  close: () => void;
  toggle: () => void;
  isOpen: boolean;
}

const CommandPaletteContext = createContext<CommandPaletteApi | null>(null);

export function CommandPaletteProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((v) => !v), []);

  // Global ⌘K / Ctrl+K toggle. Allowed from anywhere (including inputs) since
  // it is the canonical "open command palette" shortcut.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  // Lazily refresh recent sessions whenever the palette opens.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void (async () => {
      try {
        const result = await listSessions(8, 0, { force: false });
        if (!cancelled) setSessions(result);
      } catch {
        /* recent sessions are best-effort; ignore failures */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const api = useMemo<CommandPaletteApi>(
    () => ({ open, close, toggle, isOpen }),
    [open, close, toggle, isOpen],
  );

  return (
    <CommandPaletteContext.Provider value={api}>
      {children}
      <CommandPalette isOpen={isOpen} onClose={close} sessions={sessions} />
    </CommandPaletteContext.Provider>
  );
}

export function useCommandPalette(): CommandPaletteApi {
  const ctx = useContext(CommandPaletteContext);
  if (ctx) return ctx;
  return {
    open: () => {},
    close: () => {},
    toggle: () => {},
    isOpen: false,
  };
}
