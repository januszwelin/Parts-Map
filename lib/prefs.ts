"use client";

/* ════════════════════════════════════════════════════════════════════
   DEVICE PREFERENCES — small UI choices remembered per device
   ════════════════════════════════════════════════════════════════════

   Same localStorage discipline as lib/draft.ts: SSR-guarded, try/caught
   for privacy-mode browsers, and holding NO map content — these are
   pure chrome preferences (how the wheel behaves, whether the minimap
   shows). Map data stays in the MapDoc; consented drafts in lib/draft. */

const SCROLL_PAN_KEY = "pm.scrollPan";
const MINIMAP_KEY = "pm.minimap";
const AUTO_SPACE_OFF_KEY = "pm.autoSpaceOff";
const BODY_SCALE_KEY = "pm.bodyScale";

function getFlag(key: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function setFlag(key: string, on: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (on) window.localStorage.setItem(key, "1");
    else window.localStorage.removeItem(key);
  } catch {
    /* private mode or storage disabled — the pref just won't stick */
  }
}

/** Wheel pans the canvas (Ctrl/Cmd+scroll zooms) instead of zooming. */
export const getScrollPan = () => getFlag(SCROLL_PAN_KEY);
export const setScrollPan = (on: boolean) => setFlag(SCROLL_PAN_KEY, on);

/** Show the minimap (desktop, above the zoom pill). */
export const getMinimap = () => getFlag(MINIMAP_KEY);
export const setMinimap = (on: boolean) => setFlag(MINIMAP_KEY, on);

/** Auto-space. Stored INVERTED, because `getFlag` reads an absent key as
 *  false while auto-space defaults on — so the key records the departure
 *  from the default ("this person turned it off") rather than the state. */
export const getAutoSpace = () => !getFlag(AUTO_SPACE_OFF_KEY);
export const setAutoSpace = (on: boolean) => setFlag(AUTO_SPACE_OFF_KEY, !on);

function getNum(key: string, fallback: number): number {
  if (typeof window === "undefined") return fallback;
  try {
    const n = Number(window.localStorage.getItem(key));
    return Number.isFinite(n) && n > 0 ? n : fallback;
  } catch {
    return fallback;
  }
}

function setNum(key: string, v: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, String(v));
  } catch {
    /* private mode or storage disabled — the pref just won't stick */
  }
}

/** The hand-set body size, remembered as this device's starting point.
 *  Only ever the default for a BLANK canvas — a loaded map carries its own
 *  bodyScale in the MapDoc and that must still win, or opening a saved map
 *  would silently rescale it. Callers clamp to MIN_SCALE/MAX_SCALE. */
export const getBodyScale = (fallback: number) =>
  getNum(BODY_SCALE_KEY, fallback);
export const setBodyScale = (v: number) => setNum(BODY_SCALE_KEY, v);
