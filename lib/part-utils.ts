/* ════════════════════════════════════════════════════════════════════
   PART HELPERS — small pure lookups shared by cards, panels, and the app
   ════════════════════════════════════════════════════════════════════ */

import { REGION_BY_KEY } from "@/lib/regions";
import type { Depth, FontSize, Part, Shape } from "@/lib/types";

export const regionLabel = (key: string) => REGION_BY_KEY[key]?.label ?? key;

/** Is this part on the back of the body? A `bothViews` region — a limb, a
 *  hip, the silhouette's sides — is the same place seen from either side,
 *  so it is never "the back of" anything, whatever depth a drop happened
 *  to record. Without this, dropping on a thigh while looking at the back
 *  stamped depth:"back" on it (nearestTarget assigns depth from whichever
 *  snap set matched), and the card then wore a back tag and read as
 *  "Thigh right (back)" while sitting on the front body. */
export const partIsBack = (p: Part) => {
  if (p.offBody) return false;
  const region = REGION_BY_KEY[p.location];
  if (region?.bothViews) return false;
  return p.depth === "back" || !!region?.isBack;
};

/** Which body surface the part sits on. */
export const partSurface = (p: Part): Depth =>
  partIsBack(p) ? "back" : "front";

export const FONT_PX: Record<FontSize, number> = { s: 12, m: 14, l: 17 };
/** Human-readable names for the size chips (aria-label — "A" reads as
 *  nothing to a screen reader without one). */
export const FONT_SIZE_LABELS: Record<FontSize, string> = {
  s: "small",
  m: "medium",
  l: "large",
};
export const SHAPE_RADIUS: Record<Shape, string> = {
  rounded: "14px",
  square: "5px",
  pill: "999px",
  ellipse: "50%",
};

/** How a part's location reads as text (list + popover + export). */
export function locationDisplay(p: Part): string {
  const region = REGION_BY_KEY[p.location];
  if (!region) return p.location;
  // Via partIsBack, not p.depth: a bothViews limb can still be carrying
  // depth:"back" from a drop made while facing the back, but it is no
  // longer treated as a back part anywhere else — so the list, the editor
  // and the text export must not go on calling it "Thigh right (back)"
  // while the card sits on the front of the body.
  if (partIsBack(p) && !region.isBack) {
    return `${region.label} (back)`;
  }
  return region.label;
}
