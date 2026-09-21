"use client";

/* ════════════════════════════════════════════════════════════════════
   VIEWPORT CLAMP — keep a flow-positioned popover inside the visible box
   ════════════════════════════════════════════════════════════════════

   The part editor and the arrow popover are both placed from FLOW
   coordinates — a NodeToolbar from its node's position, the arrow popover
   from its edge's midpoint — so neither has any idea the top toolbar, the
   thumb chrome or the open parts panel is there. Left alone they land
   underneath them, where their fields can't be clicked.

   ─── Why this writes the DOM, and why to `translate` ────────────────

   The obvious shape — measure, compute a correction, put it in state,
   apply it through the transform — is a feedback loop: the effect runs
   after every render, and the rect it measures already includes the
   correction it is about to recompute. You can subtract the applied
   correction back out to recover the "true" position, and that is what
   the first version did, guarded by an equality bail-out. It still
   deadlocked: the values are sub-pixel floats that essentially never
   compare equal, and a NodeToolbar keeps moving for a few frames while
   React Flow measures a brand-new node. Adding the first part to an empty
   map threw React #185 (maximum update depth) every time, because a new
   card lands on the staging shelf below the feet — exactly where the
   bottom inset engages.

   So this measures once and writes the DOM directly: no setState, which
   makes the loop structurally impossible rather than merely guarded
   against. (The drag loop already writes transforms straight to the DOM
   for the same reason; see `registerPartInner`.)

   The correction goes to the standalone CSS `translate` property, NOT to
   `transform`. That matters twice over: the caller keeps full ownership
   of `transform` (React would otherwise skip restoring a value it thinks
   is unchanged, and we would each clobber the other), and the hook needs
   to know nothing about the caller's own offsets — so it can run before
   the caller has even computed them. `translate` composes with
   `transform` rather than replacing it. */

import { useLayoutEffect, type RefObject } from "react";
import { CHROME_INSETS } from "@/lib/tuning";

export function useViewportClamp(
  ref: RefObject<HTMLElement | null>,
  opts?: {
    /** Extra room on the left — the open desktop parts panel. */
    leftInset?: number;
    /** False leaves the element exactly where its own styles put it, for
     *  a collapsed popover that doesn't need clamping. */
    enabled?: boolean;
  },
): void {
  const leftInset = opts?.leftInset ?? 0;
  const enabled = opts?.enabled ?? true;

  /* No dependency array on purpose. The rect moves for reasons that do not
     make a clean dep list — the node moving, the viewport panning, a
     sub-popover changing size, the panel sliding — and because this writes
     no state, running on every render costs one layout read and cannot
     cascade. Correctness no longer depends on getting a dep list right,
     which is the whole point of the rewrite. */
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Always start from the uncorrected position — this is the "single
    // pass" that removes the subtract-it-back-out round trip.
    el.style.translate = "";
    if (!enabled) return;

    const r = el.getBoundingClientRect();
    // visualViewport, not innerHeight: on iOS Safari the latter spans the
    // area behind the collapsing bars, so clamping to it puts the popover
    // under them.
    const vv = window.visualViewport;
    const winW = vv?.width ?? window.innerWidth;
    const winH = vv?.height ?? window.innerHeight;
    const insetL = CHROME_INSETS.side + leftInset;

    let dx = 0;
    let dy = 0;
    if (r.left < insetL) dx = insetL - r.left;
    else if (r.right > winW - CHROME_INSETS.side) {
      dx = winW - CHROME_INSETS.side - r.right;
    }
    if (r.top < CHROME_INSETS.top) dy = CHROME_INSETS.top - r.top;
    else if (r.bottom > winH - CHROME_INSETS.bottom) {
      dy = winH - CHROME_INSETS.bottom - r.bottom;
    }
    // Too big to fit between the insets: pin the leading edge instead of
    // letting the trailing correction shove it off the other side.
    if (r.width > winW - insetL - CHROME_INSETS.side) dx = insetL - r.left;
    if (r.height > winH - CHROME_INSETS.top - CHROME_INSETS.bottom) {
      dy = CHROME_INSETS.top - r.top;
    }

    if (dx !== 0 || dy !== 0) el.style.translate = `${dx}px ${dy}px`;
  });
}
