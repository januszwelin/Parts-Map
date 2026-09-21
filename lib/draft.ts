"use client";

/* ════════════════════════════════════════════════════════════════════
   LOCAL DRAFT — on by default, so a reload never silently loses work
   ════════════════════════════════════════════════════════════════════

   The current map is mirrored to this device's localStorage and restored on
   the next visit. This used to be opt-in, on the reasoning that maps are
   sensitive psychological data (see CLAUDE.md) — but the practical effect was
   that an accidental reload destroyed someone's whole session with no warning
   and no way back, which is its own kind of harm. The default flipped; the
   privacy note and the welcome screen say so plainly.

   The flag is DELIBERATELY tri-state: "1" on, "0" off, absent = the default.
   A plain boolean would have made "never touched it" and "explicitly turned
   it off" indistinguishable, so flipping the default would silently re-enable
   storage for the very people who had opted out. Absent means "hasn't chosen",
   "0" means "chose off" and is honoured forever.

   Two keys only, and every access is guarded for SSR and for privacy-mode
   browsers that throw on storage. Turning the toggle off wipes the draft, and
   so does signing out (see toolbar.tsx / phone-sheets.tsx) — the draft is
   device-scoped, not account-scoped, so it must not outlive the session. */

import type { MapDoc } from "@/lib/types";

const ENABLED_KEY = "pm.draftEnabled";
const DRAFT_KEY = "pm.draft";

export function getDraftEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    // Absent = on. Only an explicit "0" disables it.
    return window.localStorage.getItem(ENABLED_KEY) !== "0";
  } catch {
    return false;
  }
}

export function setDraftEnabled(on: boolean): void {
  if (typeof window === "undefined") return;
  try {
    // Both states are written explicitly — see the tri-state note above.
    window.localStorage.setItem(ENABLED_KEY, on ? "1" : "0");
    if (!on) window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* private mode or storage disabled — the toggle just won't stick */
  }
}

export function saveDraft(doc: MapDoc): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(doc));
  } catch {
    /* storage full or disabled — drop it silently */
  }
}

/** The raw stored JSON, or null. Callers run it through `parseMapJson` so a
 *  tampered/stale draft is validated exactly like a file import. */
export function readDraftJson(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(DRAFT_KEY);
  } catch {
    return null;
  }
}

/** True when the stored draft holds at least one part. The save path uses
 *  this to refuse overwriting a real draft with an empty canvas — the
 *  failure that used to destroy the previous session on the first edit
 *  after a reload. Deliberately a raw shape check, not `parseMapJson`:
 *  this must stay cheap and must never throw on a stale schema. */
export function storedDraftHasParts(): boolean {
  const json = readDraftJson();
  if (!json) return false;
  try {
    const doc = JSON.parse(json) as { parts?: unknown };
    return Array.isArray(doc.parts) && doc.parts.length > 0;
  } catch {
    return false;
  }
}

export function clearDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* nothing to clean up */
  }
}
