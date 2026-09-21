"use client";

/* ════════════════════════════════════════════════════════════════════
   FIGURE CAPTION — the Front/Back control, printed under the body
   ════════════════════════════════════════════════════════════════════
   "FRONT · BACK" sits just below the figure's feet like the old
   side-by-side figure captions, but tappable — it replaces the floating
   top-center pill so nothing hovers over the canvas. The caption is
   anchored in flow coordinates (it pans with the body and follows the
   body-scale tween) but counter-scales against the viewport zoom, so it
   holds a constant on-screen size — always legible and finger-sized at
   any zoom on any device (the Figma frame-label pattern). `F` is the
   desktop fallback when the feet are off-screen. */

import React from "react";
import { useStore } from "@xyflow/react";
import { useIsPhone } from "@/hooks/use-media";
import { BODY_H } from "@/lib/tuning";
import { cardStyle } from "@/lib/ui";
import type { Depth } from "@/lib/types";

export const FigureCaption = React.memo(function FigureCaption({
  bodyScale,
  view,
  onFlip,
}: {
  bodyScale: number;
  view: Depth;
  onFlip: (d: Depth) => void;
}) {
  // Narrow selector: re-renders only when zoom changes (pans don't).
  const zoom = useStore((s) => s.transform[2]);
  return (
    <div
      className="nopan"
      role="group"
      aria-label="Which side of the body is shown"
      // A press here must never read as a pane pan/marquee start.
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        ...cardStyle,
        position: "absolute",
        left: 0,
        top: (BODY_H / 2 + 20) * bodyScale,
        transform: `translateX(-50%) scale(${1 / zoom})`,
        transformOrigin: "top center",
        // Was zIndex:-1, to read as scenery like the body art. But a
        // negative z-index inside the viewport portal paints in layer 2 of
        // the viewport's stacking context, while every edge and node paints
        // in layer 6 — and hit-testing follows paint order. An arrow's
        // invisible 20-unit `edge-interaction` path (pointer-events:
        // visibleStroke) therefore swallowed clicks straight across the
        // control. The portal is the LAST child of the viewport, so a
        // positive z-index is all it takes to make this clickable again.
        // Trade accepted: a card dropped below the feet now sits under it.
        zIndex: 1,
        display: "flex",
        alignItems: "center",
        gap: 2,
        borderRadius: 999,
        padding: 3,
        whiteSpace: "nowrap",
        pointerEvents: "all",
        touchAction: "manipulation",
      }}
    >
      {(["front", "back"] as const).map((d) => (
        <button
          key={d}
          aria-pressed={view === d}
          aria-label={`Show the ${d} of the body`}
          className="cursor-pointer transition-colors duration-150 hover:text-ink-soft motion-reduce:transition-none"
          style={{
            fontSize: 11,
            lineHeight: 1,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            padding: "7px 14px",
            borderRadius: 999,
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

/* ════════════════════════════════════════════════════════════════════
   PHONE VIEW TOGGLE — the same control, in screen space
   ════════════════════════════════════════════════════════════════════
   The caption above is anchored to the body's feet, which means it
   leaves the screen whenever the feet do. On desktop `F` covers that;
   on a phone there was NO other way to reach the back surface, so the
   one control that must always be reachable could be panned away — and
   its 25px segments were under half the 44px the rest of the phone
   chrome uses. This is screen-space chrome (a sibling of <ReactFlow>,
   so it sits above the whole canvas rather than fighting it for
   stacking order) and its segments are finger-sized. */
export const PhoneViewToggle = React.memo(function PhoneViewToggle({
  view,
  onFlip,
}: {
  view: Depth;
  onFlip: (d: Depth) => void;
}) {
  // CSS default + JS override, like the rest of the phone chrome — a
  // ≥640px landscape phone must not get the desktop treatment.
  const isPhone = useIsPhone();
  return (
    <div
      data-ui-chrome
      role="group"
      aria-label="Which side of the body is shown"
      // Clear of the top bar above it; well above the thumb chrome below.
      className={`absolute left-1/2 top-[calc(max(0.5rem,env(safe-area-inset-top))+56px)] z-20 flex -translate-x-1/2 items-center gap-1 rounded-full p-1 ${isPhone ? "" : "sm:hidden"}`}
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
