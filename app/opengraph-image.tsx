import { ImageResponse } from "next/og";
import { Mark } from "@/app/icons/mark";

/* ════════════════════════════════════════════════════════════════════
   LINK PREVIEW — the card people see when the tool is shared
   ════════════════════════════════════════════════════════════════════

   The launch path is a link posted in Circle, so this image *is* the
   app's first impression for most people. Same warm paper and sage dot
   as the icon and the canvas — quiet, no screenshot, nothing that hints
   at what anyone put on their own map.

   Rendered by Satori (next/og), which understands only a flexbox subset
   of CSS: every container carries an explicit display:flex, sizes are
   plain numbers, and there are no CSS variables — hence the literal
   hexes, which mirror globals.css (--canvas / --ink / --ink-soft /
   --line). */

export const alt = "Parts Map — a spatial canvas for IFS parts work";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#f7f5f1",
        }}
      >
        <Mark size={168} />
        <div
          style={{
            display: "flex",
            marginTop: 26,
            fontSize: 76,
            letterSpacing: -1.5,
            color: "#3a3733",
          }}
        >
          Parts Map
        </div>
        <div
          style={{
            display: "flex",
            width: 120,
            height: 1,
            marginTop: 34,
            background: "#e4e0d8",
          }}
        />
        <div
          style={{
            display: "flex",
            marginTop: 34,
            fontSize: 30,
            color: "#6f6a62",
          }}
        >
          A spatial canvas for IFS parts work
        </div>
      </div>
    ),
    { ...size },
  );
}
