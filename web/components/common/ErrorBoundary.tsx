"use client";

import React from "react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /**
   * Fallback UI. Either a static node, or a render function receiving the
   * caught error and a `reset` callback that clears the error state.
   */
  fallback?:
    | React.ReactNode
    | ((error: Error, reset: () => void) => React.ReactNode);
  /** Optional side-effect hook for logging/telemetry. */
  onError?: (error: Error, info: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Reusable client error boundary for isolating in-page widgets so one failing
 * component doesn't blank the whole route. For full-route recovery prefer the
 * App Router `error.tsx` files.
 */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    this.props.onError?.(error, info);
    if (process.env.NODE_ENV !== "production") {
      console.error("ErrorBoundary caught:", error, info);
    }
  }

  reset = (): void => {
    this.setState({ error: null });
  };

  render(): React.ReactNode {
    const { error } = this.state;
    if (error) {
      const { fallback } = this.props;
      if (typeof fallback === "function") {
        return fallback(error, this.reset);
      }
      return fallback ?? null;
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
