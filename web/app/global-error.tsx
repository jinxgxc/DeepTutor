"use client";

/* eslint-disable i18n/no-literal-ui-text --
   global-error replaces the root layout on a crash and cannot use the i18n
   provider, so its copy is intentionally hardcoded English. */

import { useEffect } from "react";

/**
 * Root-level error fallback. Replaces the entire app shell when an error
 * escapes all nested boundaries, so it must render its own <html>/<body> and
 * cannot depend on providers (i18n, theme). Styling is inlined for the same
 * reason. Kept intentionally minimal and dependency-free.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global application error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily:
            "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          background: "#faf9f6",
          color: "#1f1d1b",
        }}
      >
        <div style={{ maxWidth: 420, padding: "2rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.25rem", margin: "0 0 0.5rem" }}>
            Something went wrong
          </h1>
          <p
            style={{
              fontSize: "0.9rem",
              color: "#6b655f",
              margin: "0 0 1.25rem",
              lineHeight: 1.5,
            }}
          >
            The application ran into an unexpected error. Please try again, or
            reload the page if the problem persists.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              cursor: "pointer",
              border: "none",
              borderRadius: 8,
              padding: "0.55rem 1.1rem",
              fontSize: "0.9rem",
              fontWeight: 600,
              color: "#ffffff",
              background: "#b0501e",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
