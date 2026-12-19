/**
 * Pure state logic for the toast system — kept dependency-free so it can be
 * unit-tested with the node test runner (no React/DOM required).
 */

export type ToastKind = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  kind: ToastKind;
  message: string;
  /** Auto-dismiss delay in ms. 0 (or negative) means "do not auto-dismiss". */
  duration: number;
}

export const DEFAULT_TOAST_DURATION = 3500;
/** Hard cap so a burst of errors can't push the stack off-screen. */
export const MAX_TOASTS = 4;

export type ToastAction =
  | { type: "add"; toast: ToastItem }
  | { type: "dismiss"; id: string }
  | { type: "clear" };

export function toastReducer(
  state: ToastItem[],
  action: ToastAction,
): ToastItem[] {
  switch (action.type) {
    case "add": {
      // De-dupe by id; newest kept, drop oldest beyond MAX_TOASTS.
      const next = [...state.filter((t) => t.id !== action.toast.id), action.toast];
      return next.slice(-MAX_TOASTS);
    }
    case "dismiss":
      return state.filter((t) => t.id !== action.id);
    case "clear":
      return [];
    default:
      return state;
  }
}

let _counter = 0;

/** Generate a process-unique toast id (monotonic; safe for keys). */
export function nextToastId(): string {
  _counter += 1;
  return `toast-${Date.now()}-${_counter}`;
}
