# Shared UI Primitives

Reusable, theme-aware building blocks for the DeepTutor web app. All primitives
use CSS-variable design tokens (`var(--…)`) so they adapt automatically to the
four themes (light / dark / glass / snow).

## Button (`Button.tsx`)

Themed button with variants, sizes, loading state, and a visible
`focus-visible` ring for keyboard users.

```tsx
import Button from "@/components/ui/Button";

<Button variant="primary" size="sm" loading={submitting} icon={<Plus size={14} />}>
  Create
</Button>
```

- `variant`: `primary | secondary | danger | ghost`
- `size`: `sm | md | lg`
- `loading`: shows a spinner and sets `aria-busy`
- Forwards all native `<button>` props.

## Spinner / LoadingState (`Spinner.tsx`)

Accessible loading indicators. `Spinner` wraps the icon in a `role="status"`
element with a visually-hidden label; `LoadingState` centers a spinner with an
optional message for full-panel placeholders.

```tsx
import { Spinner, LoadingState } from "@/components/ui/Spinner";

<Spinner size="sm" />
<LoadingState message="Loading knowledge bases…" />
```

## EmptyState (`EmptyState.tsx`)

Standard empty-state placeholder: icon + title + description + optional action.

```tsx
import { EmptyState } from "@/components/ui/EmptyState";

<EmptyState
  icon={<NotebookPen />}
  title="This notebook is empty for now."
  description="Add a record to get started."
  action={<Button size="sm">New record</Button>}
/>
```

## Toast (`Toast.tsx` + `@/context/ToastContext`)

App-wide notifications. The `ToastProvider` is mounted once in `app/layout.tsx`;
consumers call the `useToast()` hook.

```tsx
import { useToast } from "@/context/ToastContext";

const toast = useToast();
toast.success("Saved");
toast.error("Failed to copy to clipboard");
toast.info("Re-indexing started", { duration: 5000 });
```

- Errors render with `role="alert"` (assertive); success/info use a polite live
  region.
- Auto-dismiss (errors persist a bit longer); stack capped at `MAX_TOASTS`.
- `useToast()` is safe to call outside the provider (returns no-ops).
- Pure state logic lives in `@/lib/toast-reducer` and is unit-tested
  (`tests/toast-reducer.test.ts`).

## Modal (`@/components/common/Modal`)

Accessible dialog base: `role="dialog"`, `aria-modal`, `aria-labelledby`,
focus-into-dialog on open, Tab focus trap, focus restore on close, Escape to
close, and body-scroll lock.

```tsx
import Modal from "@/components/common/Modal";

<Modal isOpen={open} onClose={close} title="Create knowledge base" footer={…}>
  …
</Modal>
```

## Command Palette (`CommandPalette.tsx` + `@/context/CommandPaletteContext`) The `CommandPaletteProvider` is mounted
once in `app/(workspace)/layout.tsx`; it owns open state, the global hotkey
listener, and lazily loads recent sessions. Consumers can open it via the
`useCommandPalette()` hook.

```tsx
import { useCommandPalette } from "@/context/CommandPaletteContext";

const palette = useCommandPalette();
<button onClick={palette.open}>Search…</button>
```

- **⌘K / Ctrl+K** toggles it from anywhere; **Esc** closes; **↑/↓** move the
  highlight (wrap-around); **Enter** activates.
- Groups: Navigation (from `@/lib/nav-items`), Recent chats, Actions (New chat,
  Switch theme).
- Accessible combobox + dialog: `role="dialog"`/`aria-modal`, the input is a
  `role="combobox"` with `aria-activedescendant`, results are a `role="listbox"`
  of `role="option"`, plus an `aria-live` result count. Focus is trapped to the
  input and restored on close.
- Filtering uses the pure, unit-tested `@/lib/command-filter` (subsequence
  fuzzy match) — see `tests/command-filter.test.ts`.

## Error resilience

App-wide crash recovery via the Next.js App Router conventions plus a reusable
boundary:

- `app/global-error.tsx` — root fallback (renders its own `<html>/<body>`,
  provider-free; copy is intentionally hardcoded English).
- `app/(workspace)/error.tsx` and `app/(utility)/error.tsx` — per-segment
  recovery UIs that receive `{ error, reset }` and render a "Try again".
- `app/not-found.tsx` — themed 404 with a "Go home" action.
- `components/common/ErrorState.tsx` — shared presentational error/recovery
  state (auto-focuses the primary action). Powers the files above and the
  boundary fallback.
- `components/common/ErrorBoundary.tsx` — reusable client boundary for isolating
  in-page widgets (`fallback` node or `(error, reset) => node`).

## Confirm dialog (`ConfirmDialog.tsx` + `@/context/ConfirmContext`)

Themed replacement for native `window.confirm`. The `ConfirmProvider` is mounted
once in the root layout; call the promise-based `useConfirm()` hook.

```tsx
import { useConfirm } from "@/context/ConfirmContext";

const confirm = useConfirm();
const ok = await confirm({
  title: t('Delete "{{name}}"?', { name }),
  message: t("This action cannot be undone."),
  confirmLabel: t("Delete"),
  destructive: true,
});
if (ok) await remove();
```

- `role="alertdialog"`, labelled/described by title/message, Cancel (safe button)
  auto-focused, Enter confirms / Esc cancels, backdrop click cancels.
- `destructive` switches the confirm button to the danger variant.
- `useConfirm()` falls back to native `window.confirm` outside a provider.

## Motion & reduced-motion

Overlay entrance animations and a global reduced-motion guard live in
`app/globals.css`:

- `.animate-in` + composable modifiers `.fade-in`, `.zoom-in-95`,
  `.slide-in-from-bottom-2` back the entrance animations used by `Modal`,
  `Toast`, `CommandPalette`, and `ConfirmDialog` (previously no-op classes).
  Modifiers compose via CSS custom properties into one `enter` keyframe, e.g.
  `animate-in fade-in zoom-in-95` fades and scales together (~180ms).
- `@media (prefers-reduced-motion: reduce)` collapses all animation/transition
  durations, stops the decorative `session-pulse`, and disables entrance
  animations. The resting state is always fully visible, so reduced motion
  never leaves content stuck hidden (verified by an audit test).
- `.press` — opt-in tactile feedback: elements scale to 0.97 while `:active`
  (click/tap) with a 120ms transition. Reduced-motion-safe (the guard no-ops the
  transform). Used by the shared `Button` and the sidebar nav/actions.
- Chat message rows animate in once on mount (`animate-in fade-in` for assistant,
  `+ slide-in-from-bottom-2` for user) — calm, one-shot, and disabled under
  reduced motion.

## Chat: Jump to Latest

`components/chat/home/JumpToLatestButton.tsx` is a floating "scroll to latest"
button shown on the chat surface only when the user has scrolled up away from
the bottom. The reactive `isAtBottom` signal comes from `useChatAutoScroll`
(backed by the pure, unit-tested `@/lib/chat-scroll` `isNearBottom`). Clicking
smooth-scrolls to the newest message and resumes auto-follow. It is an
accessible labelled button with a focus-visible ring and respects reduced
motion.

## Per-route document titles

`components/common/RouteTitle.tsx` (mounted once in each route-group layout)
renders a `<title>` element derived from the current pathname, so every browser
tab shows a distinct `<Page> · DeepTutor` title (covering both client and server
pages, and present in SSR HTML). The root layout intentionally omits
`metadata.title` so this is the single source of the document title. Pathname →
page-name resolution is the pure, unit-tested `@/lib/route-title`
(`titleForPathname` longest-prefix match + `formatDocumentTitle`), mirroring the
sidebar nav labels. See `tests/route-title.test.ts`.

## Adoption status

These primitives are introduced incrementally. Current seed adoptions:
`Spinner`/`LoadingState` (KnowledgePage, MemorySection, QuestionBankSection),
`Button` + `Modal` (CreateKbModal), `EmptyState` (NotebooksSection),
`Toast` (VisualizationViewer copy-failure), and the `CommandPalette` (mounted
app-wide in the workspace layout, with a ⌘K hint button in the sidebar).
`ConfirmDialog`/`useConfirm` is adopted across all destructive flows
(WorkspaceSidebar, KnowledgePage, NotebooksSection, ChatHistorySection,
UtilitySidebar, SkillsSection, QuestionBankSection, MemorySection, the notebook
page, and the TutorBot/Souls tabs) — no native `window.confirm` remains outside
the `useConfirm` fallback. Copy actions give feedback via `useToast` (chat
assistant-message copy shows success/error toasts).
Migrating the remaining raw `<button>`/overlay/spinner call sites is tracked as
follow-up.
