"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useRef,
} from "react";
import { useTranslation } from "react-i18next";
import {
  DEFAULT_TOAST_DURATION,
  nextToastId,
  toastReducer,
  type ToastItem,
  type ToastKind,
} from "@/lib/toast-reducer";
import { ToastViewport } from "@/components/ui/Toast";

interface ToastOptions {
  duration?: number;
}

interface ToastApi {
  show: (kind: ToastKind, message: string, options?: ToastOptions) => string;
  success: (message: string, options?: ToastOptions) => string;
  error: (message: string, options?: ToastOptions) => string;
  info: (message: string, options?: ToastOptions) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const [toasts, dispatch] = useReducer(toastReducer, []);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    dispatch({ type: "dismiss", id });
  }, []);

  const show = useCallback(
    (kind: ToastKind, message: string, options?: ToastOptions): string => {
      const id = nextToastId();
      // Errors persist longer by default so they aren't missed.
      const fallback =
        kind === "error" ? DEFAULT_TOAST_DURATION + 2000 : DEFAULT_TOAST_DURATION;
      const duration = options?.duration ?? fallback;
      dispatch({ type: "add", toast: { id, kind, message, duration } });
      if (duration > 0) {
        const timer = setTimeout(() => dismiss(id), duration);
        timers.current.set(id, timer);
      }
      return id;
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (message, options) => show("success", message, options),
      error: (message, options) => show("error", message, options),
      info: (message, options) => show("info", message, options),
      dismiss,
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastViewport
        toasts={toasts}
        onDismiss={dismiss}
        dismissLabel={t("Dismiss notification")}
      />
    </ToastContext.Provider>
  );
}

/**
 * Access the toast API. Safe to call outside a provider — returns no-op
 * functions so callers never crash if the provider is missing.
 */
export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (ctx) return ctx;
  const noop = () => "";
  return {
    show: noop,
    success: noop,
    error: noop,
    info: noop,
    dismiss: () => {},
  };
}

export type { ToastItem };
