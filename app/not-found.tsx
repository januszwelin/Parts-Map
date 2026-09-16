import type { Metadata } from "next";
import Link from "next/link";
import { BrandVignette } from "@/components/brand-vignette";

/* ════════════════════════════════════════════════════════════════════
   404 — a wrong turn, said kindly
   ════════════════════════════════════════════════════════════════════

   Next's default 404 is a stark black-on-white system page; landing on
   it from a shared link reads as "the tool is broken." This one wears
   the same face as the privacy note, and says the one thing a person
   actually wants to know here: nothing of theirs was lost.

   Owns its own scroll — the root layout locks body scrolling for the
   canvas. */

export const metadata: Metadata = {
  title: "Not found — Parts Map",
  robots: { index: false, follow: false },
};

export default function NotFound() {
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
          This page isn&apos;t here
        </h1>
        <p
          className="mt-2.5 text-sm leading-relaxed"
          style={{ color: "var(--ink-soft)" }}
        >
          The link may be old, or the address slightly off. Nothing of yours has
          been lost — your maps are where you left them.
        </p>
        <Link
          href="/"
          className="mt-7 rounded-full px-5 py-2.5 text-[13px] font-medium transition-colors"
          style={{ background: "var(--accent-strong)", color: "#fff" }}
        >
          Back to the map
        </Link>
      </main>
    </div>
  );
}
