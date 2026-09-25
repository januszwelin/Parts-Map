/* ════════════════════════════════════════════════════════════════════
   EXPORTS — shareable map text (native share sheet with clipboard
   fallback) + PNG flowchart/map downloads and shares
   ════════════════════════════════════════════════════════════════════ */

import type { Arrow, Part, Depth } from "@/lib/types";
import type { XYPosition } from "@xyflow/react";
import { BODY_H, BODY_W, ARROW_INK } from "@/lib/tuning";
import { derivePositions, partParked, rectEdgePoint } from "@/lib/geometry";
import { BODY_PATHS, BODY_BACK_DETAIL } from "@/lib/body-paths";
import { FONT_PX, SHAPE_RADIUS, locationDisplay } from "@/lib/part-utils";

/** Clipboard write with a legacy fallback (non-secure contexts, denied
 *  permission). Resolves true only when the text actually copied — the
 *  "copied ✓" feedback must never lie. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** All arrows as a copyable text flowchart, one relationship per line:
 *  `[Source] -> label -> [Target]` (or `[Source] -> [Target]` when
 *  unlabeled). Ordered as a readable tree — roots first (parts that are
 *  sources but never targets), walked depth-first; anything cyclic or
 *  detached follows. Parts with no arrows are omitted. */
export function relationshipsText(parts: Part[], arrows: Arrow[]): string {
  const nameOf = new Map(parts.map((p) => [p.id, p.name]));
  const bySource = new Map<string, Arrow[]>();
  for (const a of arrows) {
    const list = bySource.get(a.sourceId);
    if (list) list.push(a);
    else bySource.set(a.sourceId, [a]);
  }
  const line = (a: Arrow) => {
    const src = nameOf.get(a.sourceId) ?? "?";
    const tgt = nameOf.get(a.targetId) ?? "?";
    return a.label
      ? `[${src}] -> ${a.label} -> [${tgt}]`
      : `[${src}] -> [${tgt}]`;
  };
  const emitted = new Set<string>();
  const lines: string[] = [];
  const walk = (partId: string) => {
    for (const a of bySource.get(partId) ?? []) {
      if (emitted.has(a.id)) continue;
      emitted.add(a.id);
      lines.push(line(a));
      walk(a.targetId);
    }
  };
  const targets = new Set(arrows.map((a) => a.targetId));
  for (const a of arrows) {
    if (!targets.has(a.sourceId)) walk(a.sourceId);
  }
  for (const a of arrows) {
    if (!emitted.has(a.id)) {
      emitted.add(a.id);
      lines.push(line(a));
      walk(a.targetId);
    }
  }
  return lines.join("\n");
}

/** The whole map as one readable, shareable text: every part with its
 *  location (and note), then the relationship lines from
 *  `relationshipsText`. One payload for the native share sheet or the
 *  clipboard — replaces the old separate "copy list" and "copy
 *  relationships" actions. */
export function mapText(parts: Part[], arrows: Arrow[]): string {
  const head = `My parts map: ${parts.length} part${parts.length === 1 ? "" : "s"}`;
  const rows = parts.map((p) => {
    const note = p.note ? ` · ${p.note}` : "";
    return `${p.name}: ${locationDisplay(p)}${note}`;
  });
  const rel = relationshipsText(parts, arrows);
  return [head, "", ...rows, ...(rel ? ["", "Relationships:", rel] : [])].join(
    "\n",
  );
}

/** Hand text to the OS share sheet where one exists (phones), falling
 *  back to the clipboard. "cancelled" means the person closed the share
 *  sheet themselves — not a failure, callers stay quiet about it. */
export async function shareText(
  text: string,
): Promise<"shared" | "copied" | "cancelled" | "failed"> {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function"
  ) {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        return "cancelled";
      }
      // NotAllowedError and friends — fall through to the clipboard.
    }
  }
  return (await copyText(text)) ? "copied" : "failed";
}

/* ——— Flowchart PNG export ———
   A layered top-down drawing of the relationship graph: part cards in
   their colors, arrows in their colors with midpoint label pills. Same
   conventions as the text export — roots first, parts with no arrows
   omitted. All colors are literals (the SVG is rasterized outside the
   page, where CSS variables don't exist). */

const FLOW_NODE_H = 44;
const FLOW_H_GAP = 48;
const FLOW_V_GAP = 72;
const FLOW_MARGIN = 32;
const FLOW_FONT_STACK = "ui-sans-serif, system-ui, sans-serif";

type FlowNode = {
  part: Part;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

/** Layered layout: roots (sources never targets) on top, each edge
 *  pushing its target below its source (back-edges in cycles are left
 *  where they are), one barycenter pass to reduce crossings. */
function layoutFlowchart(
  parts: Part[],
  arrows: Arrow[],
  measure: (text: string, px: number) => number,
): { nodes: FlowNode[]; byId: Map<string, FlowNode>; edges: Arrow[] } {
  const connected = new Set<string>();
  for (const a of arrows) {
    connected.add(a.sourceId);
    connected.add(a.targetId);
  }
  const included = parts.filter((p) => connected.has(p.id));
  const partById = new Map(included.map((p) => [p.id, p]));
  const edges = arrows.filter(
    (a) => partById.has(a.sourceId) && partById.has(a.targetId),
  );

  const bySource = new Map<string, Arrow[]>();
  for (const a of edges) {
    const list = bySource.get(a.sourceId);
    if (list) list.push(a);
    else bySource.set(a.sourceId, [a]);
  }

  // Longest-path layering by DFS from the roots; the on-stack guard
  // skips back-edges, so cycles keep their first assigned layer.
  const layerOf = new Map<string, number>();
  const onStack = new Set<string>();
  const assign = (id: string, l: number) => {
    if (onStack.has(id)) return;
    if ((layerOf.get(id) ?? -1) >= l) return;
    layerOf.set(id, l);
    onStack.add(id);
    for (const a of bySource.get(id) ?? []) assign(a.targetId, l + 1);
    onStack.delete(id);
  };
  const targets = new Set(edges.map((a) => a.targetId));
  for (const p of included) if (!targets.has(p.id)) assign(p.id, 0);
  for (const p of included) if (!layerOf.has(p.id)) assign(p.id, 0);

  // Compact layer values into contiguous rows.
  const layerVals = [...new Set(layerOf.values())].sort((a, b) => a - b);
  const rowIdx = new Map(layerVals.map((v, i) => [v, i]));
  const rows: string[][] = layerVals.map(() => []);
  for (const p of included) rows[rowIdx.get(layerOf.get(p.id)!)!].push(p.id);
  const nameOf = (id: string) => partById.get(id)!.name;
  for (const row of rows) row.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

  // One barycenter pass: order each row under the mean position of its
  // parents in the row above.
  const parentsOf = new Map<string, string[]>();
  for (const a of edges) {
    const list = parentsOf.get(a.targetId);
    if (list) list.push(a.sourceId);
    else parentsOf.set(a.targetId, [a.sourceId]);
  }
  for (let r = 1; r < rows.length; r++) {
    const above = new Map(rows[r - 1].map((id, i) => [id, i]));
    const bary = (id: string) => {
      const ps = (parentsOf.get(id) ?? [])
        .map((p) => above.get(p))
        .filter((v): v is number => v !== undefined);
      return ps.length ? ps.reduce((s, v) => s + v, 0) / ps.length : 1e9;
    };
    rows[r].sort(
      (a, b) => bary(a) - bary(b) || nameOf(a).localeCompare(nameOf(b)),
    );
  }

  // Size cards to their names (ellipsized past a cap), center each row.
  const nodes: FlowNode[] = [];
  const byId = new Map<string, FlowNode>();
  rows.forEach((row, r) => {
    const sized = row.map((id) => {
      let label = partById.get(id)!.name;
      let w = measure(label, 14) + 36;
      while (w > 240 && label.length > 2) {
        label = label.slice(0, -2).trimEnd() + "…";
        w = measure(label, 14) + 36;
      }
      return { id, label, w: Math.max(90, Math.ceil(w)) };
    });
    const total =
      sized.reduce((s, n) => s + n.w, 0) + FLOW_H_GAP * (sized.length - 1);
    let x = -total / 2;
    for (const s of sized) {
      const node: FlowNode = {
        part: partById.get(s.id)!,
        label: s.label,
        x,
        y: r * (FLOW_NODE_H + FLOW_V_GAP),
        w: s.w,
        h: FLOW_NODE_H,
      };
      nodes.push(node);
      byId.set(s.id, node);
      x += s.w + FLOW_H_GAP;
    }
  });
  return { nodes, byId, edges };
}

const escapeXml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

/* ————— Arrow labels that don't sit on a card —————

   Both pictures paint arrow labels last, above the cards, so a label
   landing on a card hides the card's NAME rather than the other way
   round. That's the wrong thing to lose: an unlabelled arrow still reads
   as an arrow, an unnamed part reads as nothing. Neither picture can
   simply reorder its way out of it (paint labels first and the card hides
   the label instead), so the label moves off the collision. */

type Box = { x: number; y: number; w: number; h: number };

const LABEL_H = 18;
/** How far a label must stay off a card's edge before it reads as clear. */
const LABEL_CLEARANCE = 4;

const boxesOverlap = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Point on a cubic Bézier at t. The flowchart's midpoint used to be an
 *  inlined t=0.5 closed form; labels now need other t values too. */
function cubicAt(
  p0: XYPosition,
  p1: XYPosition,
  p2: XYPosition,
  p3: XYPosition,
  t: number,
): XYPosition {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

/** Walk an arrow's own path for a seat where its label clears every card.
 *  The midpoint is tried first (that's where a label belongs), then points
 *  either side of it; if the whole path is crowded, step perpendicular off
 *  the line, which always works but reads as slightly untethered. */
function clearLabelPoint(
  at: (t: number) => XYPosition,
  labelW: number,
  obstacles: Box[],
): XYPosition {
  const hits = (p: XYPosition) =>
    obstacles.some((o) =>
      boxesOverlap(
        { x: p.x - labelW / 2, y: p.y - LABEL_H / 2, w: labelW, h: LABEL_H },
        o,
      ),
    );
  for (const t of [0.5, 0.38, 0.62, 0.28, 0.72]) {
    const p = at(t);
    if (!hits(p)) return p;
  }
  const p = at(0.5);
  const before = at(0.46);
  const after = at(0.54);
  const dx = after.x - before.x;
  const dy = after.y - before.y;
  const len = Math.hypot(dx, dy) || 1;
  const off = LABEL_H / 2 + 14;
  for (const side of [1, -1]) {
    const cand = {
      x: p.x + ((-dy / len) * off) * side,
      y: p.y + ((dx / len) * off) * side,
    };
    if (!hits(cand)) return cand;
  }
  return p;
}

/** The label's pill + text, centred on `at`. Shared by both pictures. */
function labelPieces(text: string, at: XYPosition, pw: number): string[] {
  return [
    `<rect x="${at.x - pw / 2}" y="${at.y - LABEL_H / 2}" width="${pw}" height="${LABEL_H}" rx="9" fill="#fdfcfa" stroke="#e4e0d8"/>`,
    `<text x="${at.x}" y="${at.y}" text-anchor="middle" dominant-baseline="central" font-family="${FLOW_FONT_STACK}" font-size="11" fill="#6f6a62">${escapeXml(text)}</text>`,
  ];
}

/** The relationship graph as a self-contained SVG string (no CSS vars,
 *  no external refs — safe to rasterize). Null when there are no arrows. */
function flowchartSvg(
  parts: Part[],
  arrows: Arrow[],
): { svg: string; w: number; h: number } | null {
  const ctx = document.createElement("canvas").getContext("2d");
  const measure = (text: string, px: number) => {
    if (!ctx) return text.length * px * 0.55;
    ctx.font = `${px}px ${FLOW_FONT_STACK}`;
    return ctx.measureText(text).width;
  };
  const { nodes, byId, edges } = layoutFlowchart(parts, arrows, measure);
  if (!nodes.length) return null;

  const minX = Math.min(...nodes.map((n) => n.x)) - FLOW_MARGIN;
  const maxX = Math.max(...nodes.map((n) => n.x + n.w)) + FLOW_MARGIN;
  const maxY = Math.max(...nodes.map((n) => n.y + n.h)) + FLOW_MARGIN;
  const w = Math.ceil(maxX - minX);
  const h = Math.ceil(maxY + FLOW_MARGIN);
  const ox = -minX; // shift into positive coordinates
  const oy = FLOW_MARGIN;

  // Arrows are black-only now — one shared marker instead of one per color.
  const defs = `<marker id="fc-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${ARROW_INK}"/></marker>`;

  // Every card, as an obstacle a label must not land on.
  const obstacles: Box[] = nodes.map((n) => ({
    x: ox + n.x - LABEL_CLEARANCE,
    y: oy + n.y - LABEL_CLEARANCE,
    w: n.w + LABEL_CLEARANCE * 2,
    h: n.h + LABEL_CLEARANCE * 2,
  }));

  const pieces: string[] = [];
  // Arrow labels are collected separately and painted last (above the node
  // cards) — otherwise a card overlapping an arrow's midpoint hides its
  // label, since SVG paints in document order.
  const labels: string[] = [];
  for (const a of edges) {
    const s = byId.get(a.sourceId)!;
    const t = byId.get(a.targetId)!;
    let p0: XYPosition;
    let p1: XYPosition;
    let p2: XYPosition;
    let p3: XYPosition;
    if (t.y > s.y) {
      // downward: smooth vertical cubic, bottom center → top center
      const x0 = ox + s.x + s.w / 2;
      const y0 = oy + s.y + s.h;
      const x1 = ox + t.x + t.w / 2;
      const y1 = oy + t.y;
      const k = Math.max(24, (y1 - y0) * 0.4);
      p0 = { x: x0, y: y0 };
      p1 = { x: x0, y: y0 + k };
      p2 = { x: x1, y: y1 - k };
      p3 = { x: x1, y: y1 };
    } else {
      // back / same-layer edge (a cycle): bow around the right side
      const x0 = ox + s.x + s.w;
      const y0 = oy + s.y + s.h / 2;
      const x1 = ox + t.x + t.w;
      const y1 = oy + t.y + t.h / 2;
      const k = 64;
      p0 = { x: x0, y: y0 };
      p1 = { x: x0 + k, y: y0 };
      p2 = { x: x1 + k, y: y1 };
      p3 = { x: x1, y: y1 };
    }
    const d = `M${p0.x} ${p0.y} C${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`;
    pieces.push(
      `<path d="${d}" fill="none" stroke="${ARROW_INK}" stroke-width="2" marker-end="url(#fc-arrow)"/>`,
    );
    if (a.label) {
      const pw = Math.ceil(measure(a.label, 11)) + 16;
      const at = clearLabelPoint(
        (tt) => cubicAt(p0, p1, p2, p3, tt),
        pw,
        obstacles,
      );
      labels.push(...labelPieces(a.label, at, pw));
    }
  }
  // nodes above the edge lines…
  for (const n of nodes) {
    pieces.push(
      `<rect x="${ox + n.x}" y="${oy + n.y}" width="${n.w}" height="${n.h}" rx="14" fill="${n.part.color}" stroke="rgba(58,55,51,0.08)"/>`,
      `<text x="${ox + n.x + n.w / 2}" y="${oy + n.y + n.h / 2}" text-anchor="middle" dominant-baseline="central" font-family="${FLOW_FONT_STACK}" font-size="14" fill="#3a3733">${escapeXml(n.label)}</text>`,
    );
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<defs>${defs}</defs>` +
    `<rect width="${w}" height="${h}" fill="#f7f5f1"/>` +
    pieces.join("") +
    // …and arrow labels above the nodes, so they're never occluded.
    labels.join("") +
    `</svg>`;
  return { svg, w, h };
}

/** Rasterize an SVG string to a PNG blob — null on any failure. Shared by
 *  the download and native-share paths below.
 *
 *  `scale` is the pixel multiplier: the flowchart takes the default 2×
 *  because its size follows the graph, so more pixels is simply a better
 *  picture. The map picture passes 1 — it already composes itself into a
 *  fixed 1920×1080 frame, and doubling that would hand people a 4K file
 *  nobody asked for. */
async function svgToPngBlob(
  svg: string,
  w: number,
  h: number,
  scale = 2,
): Promise<Blob | null> {
  const url = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("svg decode failed"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = w * scale;
    canvas.height = h * scale;
    const c = canvas.getContext("2d");
    if (!c) return null;
    c.scale(scale, scale);
    c.drawImage(img, 0, 0);
    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function downloadBlob(blob: Blob, filename: string): boolean {
  try {
    const dl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = dl;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(dl);
    return true;
  } catch {
    return false;
  }
}

/** Rasterize an SVG string and download it as a PNG. Resolves true only
 *  when the file was actually handed to the browser — the "exported ✓"
 *  feedback must never lie. */
async function rasterizeSvgToPng(
  svg: string,
  w: number,
  h: number,
  filename: string,
  scale = 2,
): Promise<boolean> {
  const png = await svgToPngBlob(svg, w, h, scale);
  return png ? downloadBlob(png, filename) : false;
}

/** Hand a rasterized PNG to the OS share sheet (phones — save to Photos,
 *  message it on…); where files can't be shared, fall back to a plain
 *  download so the action never dead-ends. "cancelled" = the person
 *  closed the share sheet, not a failure. */
async function sharePng(
  svg: string,
  w: number,
  h: number,
  filename: string,
  scale = 2,
): Promise<"shared" | "downloaded" | "cancelled" | "failed"> {
  const png = await svgToPngBlob(svg, w, h, scale);
  if (!png) return "failed";
  const file = new File([png], filename, { type: "image/png" });
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    navigator.canShare?.({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        return "cancelled";
      }
      // fall through to the download
    }
  }
  return downloadBlob(png, filename) ? "downloaded" : "failed";
}

/** Rasterize the flowchart SVG at 2× and download it as a PNG. Resolves
 *  true only when the file was actually handed to the browser — the
 *  "exported ✓" feedback must never lie. */
export async function downloadFlowchartPng(
  parts: Part[],
  arrows: Arrow[],
): Promise<boolean> {
  const built = flowchartSvg(parts, arrows);
  if (!built) return false;
  return rasterizeSvgToPng(built.svg, built.w, built.h, "parts-map-flowchart.png");
}

/** Share the flowchart PNG via the OS share sheet (download fallback). */
export async function shareFlowchartPng(
  parts: Part[],
  arrows: Arrow[],
): Promise<"shared" | "downloaded" | "cancelled" | "failed"> {
  const built = flowchartSvg(parts, arrows);
  if (!built) return "failed";
  return sharePng(built.svg, built.w, built.h, "parts-map-flowchart.png");
}

/* ——— Spatial map-image export ———
   Unlike the flowchart above (an abstract top-down relationship diagram),
   this draws what the person actually built: parts on the body
   silhouette, in their real positions — the same geometry the live canvas
   uses (derivePositions, the traced body paths), redrawn as a flat SVG so
   it can be rasterized outside the page. Colors are literals for the same
   reason as the flowchart export.

   BOTH surfaces are drawn, front beside back. The canvas can only ever
   show you one at a time (the other surface's cards park in the side
   lanes), and this export used to inherit that: it rendered whichever
   view you happened to be looking at and dropped every parked card, so
   half of a two-sided map silently vanished from the picture with nothing
   to say it had. A file you save and send has no toggle, so it has to
   carry the whole map.

   The output is a fixed 1920×1080 frame with the content fitted into it,
   rather than a tight crop at whatever size the map happens to be. Tight
   crops produced wild aspect ratios that every viewer, chat client and
   slide deck then re-cropped on its own terms. */

const MAP_MARGIN = 48;
const MAP_CARD_H = 44;
const MAP_CARD_MIN_W = 92;
const MAP_CARD_MAX_W = 200;
const MAP_CARD_PAD_X = 16;
const MAP_GAP = 6; // matches ARROW_GAP in floating-edge.tsx
const MAP_CAPTION_H = 24;
/** Clear air between the two figures, on top of each panel's own margin. */
const MAP_PANEL_GUTTER = 80;

const FRAME_W = 1920;
const FRAME_H = 1080;
const FRAME_PAD = 64;
/** A two-part map would otherwise be blown up to fill 1080px of height.
 *  The content is vector, so scaling up costs no sharpness — only sense. */
const FRAME_MAX_UPSCALE = 2;

type MapCard = { part: Part; label: string; pos: XYPosition; w: number; h: number };
type MapPanel = {
  depth: Depth;
  cards: MapCard[];
  byId: Map<string, MapCard>;
  /** Panel-local bounds, body centred on (0, 0), margins included. */
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  /** Horizontal shift applied when the two panels are placed side by side. */
  dx: number;
};

/** One surface's cards, sized and positioned exactly as the canvas would
 *  show them if you were looking at that surface. */
function buildPanel(
  depth: Depth,
  parts: Part[],
  bodyScale: number,
  measure: (text: string, px: number) => number,
): MapPanel {
  // Every deck fanned out, spaced by the image's own card height — a
  // collapsed deck would bury names the picture exists to show.
  const byId = new Map(parts.map((p) => [p.id, p]));
  const posMap = derivePositions(parts, bodyScale, depth, {
    expanded: "all",
    sizeOf: (id) => ({ w: 0, h: byId.get(id)?.h ?? MAP_CARD_H }),
  });
  // This surface's own cards: on-body parts that live here, plus the
  // off-body ones, which belong to no surface and so appear on both —
  // just as they stay on screen through a flip. `bothViews` regions
  // (limbs, hips, sides) are the same place seen from either side and
  // likewise show up twice.
  const shown = parts.filter((p) => !partParked(p, depth));
  const cards: MapCard[] = shown.map((p) => {
    const pos = posMap.get(p.id) ?? { x: 0, y: 0 };
    const px = FONT_PX[p.fontSize];
    let label = p.name;
    let w = p.w ?? Math.max(MAP_CARD_MIN_W, measure(label, px) + MAP_CARD_PAD_X * 2);
    if (!p.w) {
      w = Math.min(MAP_CARD_MAX_W, w);
      while (w === MAP_CARD_MAX_W && measure(label, px) + MAP_CARD_PAD_X * 2 > w && label.length > 2) {
        label = label.slice(0, -2).trimEnd() + "…";
      }
    }
    const h = p.h ?? MAP_CARD_H;
    return { part: p, label, pos, w, h };
  });

  // Bounds: the body box (always — the body is context even for an
  // all-off-body map) plus every card's full extent, then margins, with
  // room under the feet for the FRONT / BACK caption.
  const half = (BODY_H * bodyScale) / 2;
  const figHalfW = (BODY_W * bodyScale) / 2;
  let minX = -figHalfW;
  let maxX = figHalfW;
  let minY = -half;
  let maxY = half;
  for (const c of cards) {
    minX = Math.min(minX, c.pos.x - c.w / 2);
    maxX = Math.max(maxX, c.pos.x + c.w / 2);
    minY = Math.min(minY, c.pos.y - c.h / 2);
    maxY = Math.max(maxY, c.pos.y + c.h / 2);
  }
  return {
    depth,
    cards,
    byId: new Map(cards.map((c) => [c.part.id, c])),
    minX: minX - MAP_MARGIN,
    maxX: maxX + MAP_MARGIN,
    minY: minY - MAP_MARGIN,
    maxY: maxY + MAP_MARGIN + MAP_CAPTION_H,
    dx: 0,
  };
}

function mapSvg(
  parts: Part[],
  arrows: Arrow[],
  bodyScale: number,
): { svg: string; w: number; h: number } | null {
  if (!parts.length) return null;
  const ctx = document.createElement("canvas").getContext("2d");
  const measure = (text: string, px: number) => {
    if (!ctx) return text.length * px * 0.55;
    ctx.font = `${px}px ${FLOW_FONT_STACK}`;
    return ctx.measureText(text).width;
  };

  const front = buildPanel("front", parts, bodyScale, measure);
  const back = buildPanel("back", parts, bodyScale, measure);
  // Front on the left, back on the right — fixed, not keyed to whichever
  // view was open, so two exports of the same map always look alike.
  back.dx = front.maxX + MAP_PANEL_GUTTER * bodyScale - back.minX;
  const panels = [front, back];

  // Both bodies share y = 0, so only x needs composing.
  const contentMinX = front.minX + front.dx;
  const contentMaxX = back.maxX + back.dx;
  const contentMinY = Math.min(front.minY, back.minY);
  const contentMaxY = Math.max(front.maxY, back.maxY);
  const cw = contentMaxX - contentMinX;
  const ch = contentMaxY - contentMinY;
  const k = Math.min(
    (FRAME_W - FRAME_PAD * 2) / cw,
    (FRAME_H - FRAME_PAD * 2) / ch,
    FRAME_MAX_UPSCALE,
  );
  const tx = (FRAME_W - cw * k) / 2 - contentMinX * k;
  const ty = (FRAME_H - ch * k) / 2 - contentMinY * k;

  const half = (BODY_H * bodyScale) / 2;
  const bodyStroke = 'fill="none" stroke="#3a3733" stroke-opacity="0.35" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
  const figureSvg = (panel: MapPanel) => {
    const paths = BODY_PATHS.map((d) => `<path d="${d}" ${bodyStroke}/>`).join("");
    const backDetail =
      panel.depth === "back"
        ? `<g opacity="0.8">${BODY_BACK_DETAIL.map((d) => `<path d="${d}" ${bodyStroke}/>`).join("")}</g>`
        : "";
    // Same transform stack as the live BodyOutline: translate to the
    // figure's center, scale by bodyScale, offset so raw path coords
    // (0..460, 0..1000) center on that point, mirroring for the back.
    const inner =
      panel.depth === "back"
        ? `<g transform="translate(460,0) scale(-1,1)">${paths}${backDetail}</g>`
        : `${paths}${backDetail}`;
    return (
      `<g transform="translate(${panel.dx} 0) scale(${bodyScale})">` +
      `<g transform="translate(-230,-500)">${inner}</g>` +
      `</g>` +
      `<text x="${panel.dx}" y="${half + 20}" text-anchor="middle" font-family="${FLOW_FONT_STACK}" font-size="12" letter-spacing="2" fill="#847d72">${panel.depth.toUpperCase()}</text>`
    );
  };

  /** A card's centre in composed coordinates. */
  const at = (c: MapCard, panel: MapPanel): XYPosition => ({
    x: c.pos.x + panel.dx,
    y: c.pos.y,
  });

  const cardBoxes: Box[] = panels.flatMap((panel) =>
    panel.cards.map((c) => {
      const p = at(c, panel);
      return {
        x: p.x - c.w / 2 - LABEL_CLEARANCE,
        y: p.y - c.h / 2 - LABEL_CLEARANCE,
        w: c.w + LABEL_CLEARANCE * 2,
        h: c.h + LABEL_CLEARANCE * 2,
      };
    }),
  );

  const arrowPieces: string[] = [];
  // Labels ride above the cards (painted last) so an overlapping card can't
  // hide them — SVG paints in document order.
  const arrowLabels: string[] = [];
  // Arrows are black-only now — one shared marker instead of one per color.
  const arrowDefs = `<marker id="map-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${ARROW_INK}"/></marker>`;
  for (const a of arrows) {
    // Draw each arrow exactly once. Inside one panel where both ends live
    // there; otherwise across the gap, from each end's own figure — which
    // is the honest picture of a front part linked to a back one.
    const home = panels.find(
      (p) => p.byId.has(a.sourceId) && p.byId.has(a.targetId),
    );
    const sPanel = home ?? panels.find((p) => p.byId.has(a.sourceId));
    const tPanel = home ?? panels.find((p) => p.byId.has(a.targetId));
    if (!sPanel || !tPanel) continue;
    const sc = sPanel.byId.get(a.sourceId)!;
    const tc = tPanel.byId.get(a.targetId)!;
    const sCenter = at(sc, sPanel);
    const tCenter = at(tc, tPanel);
    const sp = rectEdgePoint(
      sCenter,
      sc.w + MAP_GAP * 2,
      sc.h + MAP_GAP * 2,
      tCenter,
    );
    const tp = rectEdgePoint(
      tCenter,
      tc.w + MAP_GAP * 2,
      tc.h + MAP_GAP * 2,
      sCenter,
    );
    arrowPieces.push(
      `<path d="M${sp.x} ${sp.y} L${tp.x} ${tp.y}" fill="none" stroke="${ARROW_INK}" stroke-width="2" marker-end="url(#map-arrow)"/>`,
    );
    if (a.label) {
      const pw = Math.ceil(measure(a.label, 11)) + 16;
      const seat = clearLabelPoint(
        (t) => ({ x: sp.x + (tp.x - sp.x) * t, y: sp.y + (tp.y - sp.y) * t }),
        pw,
        cardBoxes,
      );
      arrowLabels.push(...labelPieces(a.label, seat, pw));
    }
  }

  const cardPieces = panels.flatMap((panel) =>
    panel.cards.map((c) => {
      const p = at(c, panel);
      const x = p.x - c.w / 2;
      const y = p.y - c.h / 2;
      // SHAPE_RADIUS's "999px"/"pill" clamps to h/2 automatically once it
      // exceeds half the rect's own height — SVG's own rx-clamping rule —
      // so parsing it straight through is enough; only "50%" (ellipse)
      // needs the dedicated <ellipse> element below instead of rx.
      const r = parseFloat(SHAPE_RADIUS[c.part.shape]);
      const shape =
        c.part.shape === "ellipse"
          ? `<ellipse cx="${p.x}" cy="${p.y}" rx="${c.w / 2}" ry="${c.h / 2}" fill="${c.part.color}" stroke="rgba(58,55,51,0.08)"/>`
          : `<rect x="${x}" y="${y}" width="${c.w}" height="${c.h}" rx="${r}" fill="${c.part.color}" stroke="rgba(58,55,51,0.08)"/>`;
      // No "back" tag on the card any more: the figure a card is standing
      // on says which surface it is, and inside the BACK panel the tag
      // would have been on every single card.
      return (
        shape +
        `<text x="${p.x}" y="${p.y}" text-anchor="middle" dominant-baseline="central" font-family="${FLOW_FONT_STACK}" font-size="${FONT_PX[c.part.fontSize]}" font-weight="${c.part.bold ? 600 : 400}"${c.part.underline ? ' text-decoration="underline"' : ""} fill="#3a3733">${escapeXml(c.label)}</text>`
      );
    }),
  );

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME_W}" height="${FRAME_H}" viewBox="0 0 ${FRAME_W} ${FRAME_H}">` +
    `<defs>${arrowDefs}</defs>` +
    `<rect width="${FRAME_W}" height="${FRAME_H}" fill="#f7f5f1"/>` +
    `<g transform="translate(${tx} ${ty}) scale(${k})">` +
    panels.map(figureSvg).join("") +
    arrowPieces.join("") +
    cardPieces.join("") +
    // arrow labels last — above the cards, so they're never occluded.
    arrowLabels.join("") +
    `</g>` +
    `</svg>`;
  return { svg, w: FRAME_W, h: FRAME_H };
}

/** Rasterize the spatial map (both figures, parts and arrows in their real
 *  positions) into a 1920×1080 PNG and download it — a picture of the
 *  actual canvas, not the abstract flowchart above. Resolves true only
 *  when the file was actually handed to the browser. */
export async function downloadMapPng(
  parts: Part[],
  arrows: Arrow[],
  bodyScale: number,
): Promise<boolean> {
  const built = mapSvg(parts, arrows, bodyScale);
  if (!built) return false;
  return rasterizeSvgToPng(built.svg, built.w, built.h, "parts-map.png", 1);
}

/** Share the spatial map PNG via the OS share sheet (download fallback). */
export async function shareMapPng(
  parts: Part[],
  arrows: Arrow[],
  bodyScale: number,
): Promise<"shared" | "downloaded" | "cancelled" | "failed"> {
  const built = mapSvg(parts, arrows, bodyScale);
  if (!built) return "failed";
  return sharePng(built.svg, built.w, built.h, "parts-map.png", 1);
}
