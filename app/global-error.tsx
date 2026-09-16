"use client";

import { useEffect } from "react";
import "./globals.css";

/* ════════════════════════════════════════════════════════════════════
   GLOBAL ERROR — the last net, when the root layout itself fails
   ════════════════════════════════════════════════════════════════════

   This replaces the root layout entirely, so it must ship its own
   <html>/<body> and import globals.css itself — and it can rely on
   nothing above it. Kept plainer than app/error.tsx on purpose: no
   shared components, no Link (the router may be the thing that broke),
   just an anchor and a retry. Rare enough that clarity beats polish. */

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f7f5f1" }}>
        <main
          style={{
            minHeight: "100dvh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            padding: "0 20px",
            textAlign: "center",
            fontFamily:
              "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
            color: "#3a3733",
          }}
        >
          <span
            aria-hidden
            style={{
              width: 44,
              height: 44,
              borderRadius: 9999,
              border: "2px solid #e4e0d8",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span
              style={{
                width: 14,
                height: 14,
                borderRadius: 9999,
                background: "#7d8b74",
              }}
            />
          </span>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 500 }}>
            Parts Map couldn&apos;t load
          </h1>
          <p
            style={{
              margin: 0,
              maxWidth: 360,
              fontSize: 14,
              lineHeight: 1.6,
              color: "#6f6a62",
            }}
          >
            Something failed before the app could start. Reloading usually fixes
            it.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 8,
              padding: "10px 20px",
              borderRadius: 9999,
              border: "none",
              background: "#6b7962",
              color: "#fff",
              fontSize: 13,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          {error.digest && (
            <p style={{ margin: 0, fontSize: 11, color: "#746e64" }}>
              Reference: {error.digest}
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
