"use client";

/* ════════════════════════════════════════════════════════════════════
   VIEW TOGGLE — the Front/Back control, in screen space
   ════════════════════════════════════════════════════════════════════

   This was once a caption printed under the figure's feet, anchored in
   flow coordinates so it panned with the body. That seat cost too much.
   Sunk under the canvas (zIndex -1) an arrow's invisible interaction
   path swallowed its clicks; lifted above the canvas (zIndex 1) it
   swallowed clicks on any card near the feet — which is exactly where
   new cards land, on the staging shelf. And being flow-anchored it could
   be panned off-screen entirely, leaving phones with no route to the
   back surface at all, since `F` is desktop-only.

   Screen space removes the whole class of problem: a sibling of
   <ReactFlow>, so it never competes with the canvas for stacking order,
   never pans away, and has finger-sized segments on every device. `F`
   remains as the desktop keyboard route.

   One rule comes with that seat: parts-map-app must render this BEFORE
   the Toolbar and PhoneTopBar. All three are z-20 chrome, so DOM order
   settles who paints on top, and a bar's dropdowns live inside the bar's
   own stacking context — a dropdown can never out-stack a later sibling
   no matter what z-index it carries. Rendered last, this pill sat on top
   of the Settings/export/account panels that open into its band.

   Its geometry is load-bearing elsewhere: the band runs from
   max(0.5rem, safe-top) + 56px to + 108px (56 + p-1 + h-11 + p-1), and
   the empty-state hint in parts-map-app clears it by sitting at + 128px.
   Move one and move the other. */

import React from "react";
import { cardStyle } from "@/lib/ui";
import type { Depth } from "@/lib/types";

export const ViewToggle = React.memo(function ViewToggle({
  view,
  onFlip,
}: {
  view: Depth;
  onFlip: (d: Depth) => void;
}) {
  return (
    <div
      data-ui-chrome
      role="group"
      aria-label="Which side of the body is shown"
      // Clear of the top bar on either layout; well above the thumb chrome.
      className="absolute left-1/2 top-[calc(max(0.5rem,env(safe-area-inset-top))+56px)] z-20 flex -translate-x-1/2 items-center gap-1 rounded-full p-1"
      style={{ ...cardStyle, touchAction: "manipulation" }}
    >
      {(["front", "back"] as const).map((d) => (
        <button
          key={d}
          aria-pressed={view === d}
          aria-label={`Show the ${d} of the body`}
          className="flex h-11 min-w-[72px] cursor-pointer items-center justify-center rounded-full transition-colors duration-150 motion-reduce:transition-none"
          style={{
            fontSize: 11,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            background: view === d ? "rgba(125,139,116,0.16)" : "transparent",
            color: view === d ? "var(--ink)" : "var(--ink-faint)",
          }}
          onClick={() => onFlip(d)}
        >
          {d}
        </button>
      ))}
    </div>
  );
});
