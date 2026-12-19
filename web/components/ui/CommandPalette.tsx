"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
  MessageSquarePlus,
  Moon,
  Search,
  Sun,
  Snowflake,
  Sparkles,
} from "lucide-react";
import {
  filterCommands,
  groupCommands,
  type CommandItem,
} from "@/lib/command-filter";
import { PRIMARY_NAV, SECONDARY_NAV } from "@/lib/nav-items";
import { setTheme, type Theme } from "@/lib/theme";
import type { SessionSummary } from "@/lib/api/session-api";

type CommandPayload = { run: () => void; icon: React.ReactNode };

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  sessions?: SessionSummary[];
}

const GROUP_NAVIGATION = "Navigation";
const GROUP_RECENT = "Recent chats";
const GROUP_ACTIONS = "Actions";

const THEME_OPTIONS: { theme: Theme; label: string; icon: React.ReactNode }[] = [
  { theme: "light", label: "Light", icon: <Sun className="h-4 w-4" /> },
  { theme: "dark", label: "Dark", icon: <Moon className="h-4 w-4" /> },
  { theme: "glass", label: "Glass", icon: <Sparkles className="h-4 w-4" /> },
  { theme: "snow", label: "Snow", icon: <Snowflake className="h-4 w-4" /> },
];

export function CommandPalette({
  isOpen,
  onClose,
  sessions = [],
}: CommandPaletteProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const baseId = useId();

  const run = useCallback(
    (fn: () => void) => {
      onClose();
      fn();
    },
    [onClose],
  );

  // Build the full command list. The icon + action live in the payload so they
  // flow through the generic filter/group helpers.
  const allItems = useMemo<CommandItem<CommandPayload>[]>(() => {
    const navEntries: CommandItem<CommandPayload>[] = [
      ...PRIMARY_NAV,
      ...SECONDARY_NAV,
    ].map((entry) => {
      const Icon = entry.icon;
      return {
        id: `nav:${entry.href}`,
        label: t(entry.label),
        keywords: entry.href,
        group: GROUP_NAVIGATION,
        payload: {
          icon: <Icon className="h-4 w-4" />,
          run: () => router.push(entry.href),
        },
      };
    });

    const recentEntries: CommandItem<CommandPayload>[] = sessions
      .slice(0, 6)
      .map((session) => ({
        id: `session:${session.session_id}`,
        label: session.title || t("Untitled chat"),
        keywords: "chat session",
        group: GROUP_RECENT,
        payload: {
          icon: <MessageSquarePlus className="h-4 w-4" />,
          run: () => router.push(`/chat/${session.session_id}`),
        },
      }));

    const actionEntries: CommandItem<CommandPayload>[] = [
      {
        id: "action:new-chat",
        label: t("New chat"),
        keywords: "create start",
        group: GROUP_ACTIONS,
        payload: {
          icon: <MessageSquarePlus className="h-4 w-4" />,
          run: () => router.push("/chat"),
        },
      },
      ...THEME_OPTIONS.map((opt) => ({
        id: `action:theme:${opt.theme}`,
        label: t("Switch theme: {{name}}", { name: t(opt.label) }),
        keywords: `theme appearance ${opt.theme}`,
        group: GROUP_ACTIONS,
        payload: { icon: opt.icon, run: () => setTheme(opt.theme) },
      })),
    ];

    return [...navEntries, ...recentEntries, ...actionEntries];
  }, [router, sessions, t]);

  const filtered = useMemo(
    () => filterCommands(allItems, query),
    [allItems, query],
  );
  const grouped = useMemo(() => groupCommands(filtered), [filtered]);

  // Flatten for keyboard navigation (mirrors render order).
  const flatItems = useMemo(
    () => grouped.flatMap((g) => g.items),
    [grouped],
  );

  // Clamp the highlight if the filtered list shrank below the current index.
  const safeActiveIndex =
    flatItems.length === 0
      ? 0
      : Math.min(activeIndex, flatItems.length - 1);

  // Focus management: focus the input on open, restore focus on close.
  useEffect(() => {
    if (!isOpen) return;
    previouslyFocused.current =
      (document.activeElement as HTMLElement | null) ?? null;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => {
      setQuery("");
      setActiveIndex(0);
      inputRef.current?.focus();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = "";
      previouslyFocused.current?.focus?.();
    };
  }, [isOpen]);

  const activateAt = useCallback(
    (index: number) => {
      const item = flatItems[index];
      if (item?.payload) run(item.payload.run);
    },
    [flatItems, run],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (flatItems.length === 0) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => {
          const base = Math.min(i, flatItems.length - 1);
          return (base + 1) % flatItems.length;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => {
          const base = Math.min(i, flatItems.length - 1);
          return (base - 1 + flatItems.length) % flatItems.length;
        });
      } else if (e.key === "Enter") {
        e.preventDefault();
        activateAt(safeActiveIndex);
      }
    },
    [safeActiveIndex, activateAt, flatItems.length, onClose],
  );

  // Keep the active option scrolled into view.
  useEffect(() => {
    if (!isOpen) return;
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-cmd-index="${safeActiveIndex}"]`,
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [safeActiveIndex, isOpen]);

  if (!isOpen) return null;

  const listboxId = `${baseId}-listbox`;
  const activeOptionId = `${baseId}-opt-${safeActiveIndex}`;

  // Running flat index across groups so data-cmd-index matches flatItems.
  let flatCursor = -1;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start justify-center bg-black/40 px-4 pt-[12vh] backdrop-blur-sm animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Command palette")}
        className="w-full max-w-[560px] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xl animate-in zoom-in-95"
        onKeyDown={handleKeyDown}
      >
        {/* Search input */}
        <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-3">
          <Search
            className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-activedescendant={flatItems.length ? activeOptionId : undefined}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder={t("Search or jump to…")}
            className="w-full bg-transparent text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none"
          />
          <kbd className="hidden shrink-0 rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted-foreground)] sm:inline">
            Esc
          </kbd>
        </div>

        {/* Results */}
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-label={t("Command palette")}
          className="max-h-[52vh] overflow-y-auto py-1.5"
        >
          {grouped.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-[var(--muted-foreground)]">
              {t("No results")}
            </li>
          ) : (
            grouped.map((group) => (
              <li key={group.group} role="presentation">
                <div className="px-4 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                  {t(group.group)}
                </div>
                <ul role="presentation">
                  {group.items.map((item) => {
                    flatCursor += 1;
                    const index = flatCursor;
                    const active = index === safeActiveIndex;
                    return (
                      <li
                        key={item.id}
                        id={`${baseId}-opt-${index}`}
                        role="option"
                        aria-selected={active}
                        data-cmd-index={index}
                        onClick={() => activateAt(index)}
                        onMouseMove={() => setActiveIndex(index)}
                        className={`mx-1.5 flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm ${
                          active
                            ? "bg-[var(--muted)] text-[var(--foreground)]"
                            : "text-[var(--foreground)]"
                        }`}
                      >
                        <span className="shrink-0 text-[var(--muted-foreground)]">
                          {item.payload?.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))
          )}
        </ul>

        {/* Live region for screen readers */}
        <div className="sr-only" aria-live="polite">
          {t("{{count}} results", { count: flatItems.length })}
        </div>
      </div>
    </div>
  );
}

export default CommandPalette;
