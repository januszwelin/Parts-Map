"use client";

import { useEffect } from "react";
import Link from "next/link";
import { BrandVignette } from "@/components/brand-vignette";

/* ════════════════════════════════════════════════════════════════════
   ERROR BOUNDARY — the calm version of a crash
   ════════════════════════════════════════════════════════════════════

   Catches render/runtime errors below the root layout. The copy is
   deliberately honest rather than soothing-but-false: this app holds
   the working map in memory on purpose (no autosave — see CLAUDE.md),
   so a crash can genuinely cost unsaved work, and saying "don't worry"
   would be a lie the next screen contradicts.

   `reset()` re-renders the crashed segment. It is offered first because
   a transient error (a failed fetch on a flaky phone connection) often
   clears on the second try without a reload. */

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Vercel captures this in the function logs; the digest below is how
    // a person's report ("it said c7f2a…") gets matched to the entry.
    console.error(error);
  }, [error]);

  return (
    <div
      className="flex h-dvh items-center justify-center overflow-y-auto px-5"
      style={{ background: "var(--canvas)" }}
    >
      <main className="fade-in flex w-full max-w-sm flex-col items-center py-12 text-center">
        <BrandVignette />
        <span
          className="mt-3 text-[11px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--ink-faint)" }}
        >
          Parts Map
        </span>
        <h1 className="mt-3 text-2xl font-medium" style={{ color: "var(--ink)" }}>
          Something went wrong
        </h1>
        <p
          className="mt-2.5 text-sm leading-relaxed"
          style={{ color: "var(--ink-soft)" }}
        >
          The app hit an unexpected error. Trying again often clears it. If you
          had a map open and hadn&apos;t saved it, it may not have survived —
          sorry.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="rounded-full px-5 py-2.5 text-[13px] font-medium"
            style={{ background: "var(--accent-strong)", color: "#fff" }}
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-full px-5 py-2.5 text-[13px] font-medium"
            style={{
              background: "var(--panel-solid)",
              border: "1px solid var(--line)",
              color: "var(--ink)",
            }}
          >
            Back to the map
          </Link>
        </div>

        {error.digest && (
          <p className="mt-6 text-[11px]" style={{ color: "var(--ink-faint)" }}>
            Reference: {error.digest}
          </p>
        )}
      </main>
    </div>
  );
}
