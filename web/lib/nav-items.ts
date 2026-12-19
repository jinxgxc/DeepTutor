import {
  BookOpen,
  Bot,
  LayoutGrid,
  Library,
  MessageSquare,
  PenLine,
  Settings,
  type LucideIcon,
} from "lucide-react";

/**
 * Canonical workspace navigation destinations.
 *
 * Single source of truth shared by the sidebar (`SidebarShell`) and the
 * command palette so the two never drift. `label` is an i18n key.
 */
export interface NavEntry {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const PRIMARY_NAV: NavEntry[] = [
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/agents", label: "TutorBot", icon: Bot },
  { href: "/co-writer", label: "Co-Writer", icon: PenLine },
  { href: "/book", label: "Book", icon: Library },
  { href: "/knowledge", label: "Knowledge", icon: BookOpen },
  { href: "/space", label: "Space", icon: LayoutGrid },
];

export const SECONDARY_NAV: NavEntry[] = [
  { href: "/settings", label: "Settings", icon: Settings },
];
