"use client";

import React from "react";
import type { Arrow, Depth, Part } from "@/lib/types";

/** Imperative API handed down to nodes/edges/panels via context so the
 *  single parts array stays the only source of truth. */
export type AppApi = {
  updatePart: (id: string, patch: Partial<Part>) => void;
  /** Returns false when the part is locked and nothing was deleted, so a
   *  caller doesn't close the editor the refusal message points at. */
  deletePart: (id: string) => boolean;
  /** Clone a part as a free-floating (off-body) copy offset from the
   *  original, so it doesn't stack on the same anchor — ready to drag. */
  duplicatePart: (id: string) => void;
  /** Text-authoritative location edit. Returns false when nothing matched. */
  setLocationText: (id: string, text: string) => boolean;
  /** Flip an on-body part between the front and back surface of its own
   *  region (valid only where the region has both) — glides like a drop. */
  setDepth: (id: string, depth: Depth) => void;
  endResize: (id: string) => void;
  updateArrow: (id: string, patch: Partial<Arrow>) => void;
  /** Draw an arrow between two parts by id — the pointer-free counterpart
   *  to dragging a connect dot, so the relationships that are the point of
   *  the tool are reachable by keyboard/switch users too. No-ops on a
   *  self-link or an exact duplicate; returns true only when an arrow was
   *  actually created (callers close sheets on real creation only). */
  connectParts: (sourceId: string, targetId: string) => boolean;
  /** Swap an arrow's source and target — IFS direction ("who protects
   *  whom") matters, and this beats delete-and-redraw. */
  reverseArrow: (id: string) => void;
  deleteArrow: (id: string) => void;
  /** Select an arrow (opens its popover) — used by the label pill. */
  selectArrow: (id: string) => void;
  /** The drag loop writes tilt/lag transforms straight to each card's
   *  inner element; nodes register those elements here. */
  registerPartInner: (id: string, el: HTMLDivElement | null) => void;
  /** A drag attempt on a non-draggable card (locked, parked on the hidden
   *  surface, or part of a multi-selection — the marquee is select-only) —
   *  React Flow emits nothing for those, so the card itself reports the
   *  gesture and this answers with a refusal tick and a one-line why. */
  noticeBlockedDrag: (id: string, reason?: "multi") => void;
};

export const AppApiContext = React.createContext<AppApi | null>(null);
export const useAppApi = () => {
  const api = React.useContext(AppApiContext);
  if (!api) throw new Error("AppApiContext missing");
  return api;
};

/** How much room the open desktop parts panel takes on the left, in screen
 *  px (0 when closed or on phone). Anything positioned from FLOW space —
 *  the part editor, which React Flow places purely from the node's
 *  position — has no other way to know the panel is there, and used to sit
 *  underneath it with its name field unclickable. Deliberately its own
 *  context rather than a field on AppApi: that is a STABLE bag of
 *  callbacks, and a value that changes when the list opens would re-render
 *  every node. Only the editor subscribes. */
export const ChromeInsetContext = React.createContext<number>(0);
export const useChromeInset = () => React.useContext(ChromeInsetContext);

/** The live parts array, exposed to the editor's "draw arrow to…" picker
 *  so it can list link targets. Deliberately separate from AppApi (which
 *  is a stable bag of callbacks): this value changes on every edit, so
 *  only the components that actually need the list subscribe to it —
 *  keeping it out of node `data` preserves PartNode's memoization. */
export const PartsListContext = React.createContext<Part[]>([]);
export const usePartsList = () => React.useContext(PartsListContext);

/** The live arrows array, for the same picker to grey out targets that
 *  are already linked. Reactive on purpose (a ref getter would go stale —
 *  the desktop popover stays open across picks); same subscription
 *  reasoning as PartsListContext. */
export const ArrowsListContext = React.createContext<Arrow[]>([]);
export const useArrowsList = () => React.useContext(ArrowsListContext);
