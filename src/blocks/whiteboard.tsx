// Whiteboard: an infinite SVG canvas for sketching boards, diagrams and flowcharts.
// Pan with space+drag, the middle mouse button, a two-finger scroll or the hand tool
// (touch pans glide on after release); zoom to the cursor with ctrl/cmd+wheel or a
// pinch. Draw rectangles, ellipses, diamonds, sticky notes, text, freehand ink, lines
// and arrows. Arrows bind to shapes (drag from the dots on a shape's sides) and
// re-route when the shapes move: straight, curved, or elbow routes that steer around
// both end shapes. Select by click, shift-click or marquee; move with alignment guides
// (optional grid snap); resize with 8 handles (shift keeps the ratio), rotate, group,
// lock, re-order, duplicate (alt-drag or cmd+D), copy/cut/paste (plain text pastes as
// a text shape), undo/redo every operation (drags are one step each). Double-click
// anything to edit its label. A style panel sets fill, stroke, width, dash, corners,
// font size, opacity and an optional hand-drawn ("sketchy") look with a stable seed per
// shape. Minimap, zoom controls, a right-click / long-press menu, SVG / PNG export and
// JSON save/load (`serialize()` / `load()` through the ref, or value/defaultValue +
// onChange).
// Accessibility: the tool bar is a real toolbar with roving focus and shortcut keys;
// every shape is a focusable element in document order with a label; arrow keys nudge
// (shift = 10px), Delete removes, Escape cancels or deselects, Enter edits the label,
// and a polite live region announces what happened. Shortcuts only fire while focus is
// inside the board, so several boards can live on one page. Motion is subtle (shapes
// pop in, the selection springs, the tool indicator slides) and calms down with
// reduced motion. The canvas itself is always left-to-right; the chrome around it uses
// logical sides, so it mirrors in RTL.
//
// The engine pieces (camera hook, history hook, geometry, routing, colours) are
// exported so presets such as the flowchart, mind map and node editor can build on them.

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  BringToFront,
  Circle,
  ClipboardPaste,
  Copy,
  Diamond,
  Download,
  Eraser,
  FolderOpen,
  Group,
  Hand,
  ImageDown,
  Lock,
  LockOpen,
  Magnet,
  Map as MapIcon,
  Maximize,
  Menu,
  Minus,
  MousePointer2,
  MoveUpRight,
  Pencil,
  Plus,
  Redo2,
  Save,
  Scissors,
  SendToBack,
  Square,
  StickyNote,
  Trash,
  Type,
  Undo2,
  Ungroup,
} from "lucide-react";

import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------------------------ */
/* Types                                                                                */
/* ------------------------------------------------------------------------------------ */

export type Vec = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };
/** screen = world * z + (x, y), in container pixels. */
export type Camera = { x: number; y: number; z: number };

export type ColorToken = "none" | "foreground" | "muted" | "primary" | "chart-1" | "chart-2" | "chart-3" | "chart-4" | "chart-5" | "destructive" | "success";
export const COLOR_TOKENS: ColorToken[] = ["none", "foreground", "muted", "primary", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5", "destructive", "success"];

export type ShapeKind = "rect" | "ellipse" | "diamond" | "text" | "sticky" | "draw" | "terminator" | "parallelogram" | "document" | "cylinder";
export const SHAPE_KINDS: ShapeKind[] = ["rect", "ellipse", "diamond", "text", "sticky", "draw", "terminator", "parallelogram", "document", "cylinder"];
export type StrokeStyle = "solid" | "dashed" | "dotted";

export type ShapeStyle = {
  fill: ColorToken;
  stroke: ColorToken;
  strokeWidth: number;
  dash: StrokeStyle;
  round: boolean;
  fontSize: number;
  opacity: number;
  sketchy: boolean;
};

export type Shape = {
  id: string;
  kind: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Radians, around the centre. */
  rotation: number;
  text: string;
  style: ShapeStyle;
  locked?: boolean;
  group?: string;
  /** Freehand ink: [x, y, pressure] in a pw × ph frame, scaled to w × h when drawn. */
  points?: number[][];
  pw?: number;
  ph?: number;
};

export type Side = "top" | "right" | "bottom" | "left";
export const SIDES: Side[] = ["top", "right", "bottom", "left"];
/** A connector end: bound to a shape (optionally a side; otherwise it picks one), or free at x, y. */
export type Endpoint = { shape?: string; side?: Side; x: number; y: number };
export type Route = "straight" | "curved" | "elbow";
export type Head = "none" | "arrow" | "dot";
export type Connector = { id: string; from: Endpoint; to: Endpoint; route: Route; head: Head; tail: Head; label: string; style: ShapeStyle };
export type Doc = { version: 1; shapes: Shape[]; connectors: Connector[] };

/* ------------------------------------------------------------------------------------ */
/* Small maths                                                                          */
/* ------------------------------------------------------------------------------------ */

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
const len = (a: Vec) => Math.hypot(a.x, a.y);
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
const norm = (a: Vec): Vec => {
  const l = len(a);
  return l < 1e-9 ? { x: 0, y: 0 } : { x: a.x / l, y: a.y / l };
};
/** Two decimals keep path strings short. */
const f = (n: number) => Math.round(n * 100) / 100;

export function rotatePoint(p: Vec, c: Vec, a: number): Vec {
  if (!a) return p;
  const s = Math.sin(a);
  const co = Math.cos(a);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * co - dy * s, y: c.y + dx * s + dy * co };
}
export const boxCenter = (b: Box): Vec => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

export function boundsOfPoints(pts: Vec[]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return pts.length ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 0, h: 0 };
}
export function unionBoxes(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  return boundsOfPoints(boxes.flatMap((b) => [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }]));
}
export const inflate = (b: Box, m: number): Box => ({ x: b.x - m, y: b.y - m, w: b.w + m * 2, h: b.h + m * 2 });
export const boxesOverlap = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const boxContains = (outer: Box, inner: Box) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

export function shapeCorners(s: Shape): Vec[] {
  const c = boxCenter(s);
  return [
    { x: s.x, y: s.y },
    { x: s.x + s.w, y: s.y },
    { x: s.x + s.w, y: s.y + s.h },
    { x: s.x, y: s.y + s.h },
  ].map((p) => rotatePoint(p, c, s.rotation));
}
/** Axis-aligned bounds, rotation included. */
export function shapeBounds(s: Shape): Box {
  return s.rotation ? boundsOfPoints(shapeCorners(s)) : { x: s.x, y: s.y, w: s.w, h: s.h };
}
/** A point in the shape's own frame: relative to its centre, rotation undone. */
function toLocal(s: Shape, p: Vec): Vec {
  const c = boxCenter(s);
  return sub(rotatePoint(p, c, -s.rotation), c);
}
export function shapeContains(s: Shape, p: Vec, tol = 0): boolean {
  const l = toLocal(s, p);
  const a = s.w / 2 + tol;
  const b = s.h / 2 + tol;
  if (s.kind === "ellipse") return (l.x * l.x) / (a * a) + (l.y * l.y) / (b * b) <= 1;
  if (s.kind === "diamond") return Math.abs(l.x) / a + Math.abs(l.y) / b <= 1;
  return Math.abs(l.x) <= a && Math.abs(l.y) <= b;
}

const SIDE_DIR: Record<Side, Vec> = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
export function sidePoint(s: Shape, side: Side, gap = 0): Vec {
  const c = boxCenter(s);
  const d = SIDE_DIR[side];
  return rotatePoint({ x: c.x + d.x * (s.w / 2 + gap), y: c.y + d.y * (s.h / 2 + gap) }, c, s.rotation);
}
export const sideNormal = (s: Shape, side: Side): Vec => rotatePoint(SIDE_DIR[side], { x: 0, y: 0 }, s.rotation);
/** The side of a shape that faces a point. */
export function facingSide(s: Shape, toward: Vec): Side {
  const l = toLocal(s, toward);
  const nx = l.x / Math.max(1, s.w);
  const ny = l.y / Math.max(1, s.h);
  if (Math.abs(nx) > Math.abs(ny)) return nx > 0 ? "right" : "left";
  return ny > 0 ? "bottom" : "top";
}
/** Where a ray from the centre toward a point leaves the shape's outline. */
export function boundaryPoint(s: Shape, toward: Vec, gap = 0): Vec {
  const c = boxCenter(s);
  const l = toLocal(s, toward);
  const d = len(l) < 1e-6 ? { x: 1, y: 0 } : l;
  const a = Math.max(1, s.w / 2);
  const b = Math.max(1, s.h / 2);
  let t: number;
  if (s.kind === "ellipse") t = 1 / Math.sqrt((d.x / a) ** 2 + (d.y / b) ** 2);
  else if (s.kind === "diamond") t = 1 / (Math.abs(d.x) / a + Math.abs(d.y) / b);
  else t = Math.min(Math.abs(d.x) > 1e-9 ? a / Math.abs(d.x) : Infinity, Math.abs(d.y) > 1e-9 ? b / Math.abs(d.y) : Infinity);
  const L = len(d);
  return rotatePoint({ x: c.x + d.x * t + (d.x / L) * gap, y: c.y + d.y * t + (d.y / L) * gap }, c, s.rotation);
}

/* ------------------------------------------------------------------------------------ */
/* Colours                                                                              */
/* ------------------------------------------------------------------------------------ */

/** A stroke / text colour as a CSS value. */
export function colorVar(t: ColorToken): string {
  if (t === "none") return "none";
  if (t === "foreground") return "var(--foreground)";
  if (t === "muted") return "var(--muted-foreground)";
  return `var(--${t})`;
}
/** A soft fill colour for a token, tinted against the card colour so text stays readable. */
export function fillVar(t: ColorToken, strength = 22): string {
  if (t === "none") return "none";
  if (t === "muted") return "var(--muted)";
  if (t === "foreground") return "color-mix(in oklch, var(--foreground) 82%, var(--card))";
  return `color-mix(in oklch, var(--${t}) ${strength}%, var(--card))`;
}

/* ------------------------------------------------------------------------------------ */
/* Paths: outlines, sketchy jitter, rounded polylines                                   */
/* ------------------------------------------------------------------------------------ */

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A smooth path through points: straight to the first midpoint, quadratic curves through the rest. */
export function smoothPath(pts: Vec[], closed: boolean): string {
  if (pts.length < 2) return pts.length ? `M${f(pts[0].x)} ${f(pts[0].y)}` : "";
  if (pts.length === 2) return `M${f(pts[0].x)} ${f(pts[0].y)}L${f(pts[1].x)} ${f(pts[1].y)}`;
  const ring = closed ? [...pts, pts[0], pts[1]] : pts;
  const m0 = closed ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : pts[0];
  let d = `M${f(m0.x)} ${f(m0.y)}`;
  const start = closed ? 1 : 1;
  const end = closed ? ring.length - 1 : ring.length - 1;
  for (let i = start; i < end; i++) {
    const p = ring[i];
    const n = ring[i + 1];
    const m = closed || i < end - 1 ? { x: (p.x + n.x) / 2, y: (p.y + n.y) / 2 } : n;
    d += `Q${f(p.x)} ${f(p.y)} ${f(m.x)} ${f(m.y)}`;
  }
  return closed ? d + "Z" : d;
}

/** Adds points along each edge so jitter bends long edges gently instead of only moving corners. */
function densify(pts: Vec[], closed: boolean, step: number): Vec[] {
  const out: Vec[] = [];
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const k = Math.max(1, Math.round(dist(a, b) / step));
    for (let j = 0; j < k; j++) out.push({ x: a.x + ((b.x - a.x) * j) / k, y: a.y + ((b.y - a.y) * j) / k });
  }
  if (!closed && pts.length) out.push(pts[pts.length - 1]);
  return out;
}

/** The hand-drawn look: each pass wobbles the outline a little differently, always the same for one seed. */
export function sketchPath(pts: Vec[], closed: boolean, seed: number, amp: number, passes = 2): string {
  const r = rng(seed);
  const dense = densify(pts, closed, 34);
  let d = "";
  for (let pass = 0; pass < passes; pass++) {
    const j = dense.map((p) => ({ x: p.x + (r() - 0.5) * amp * 2, y: p.y + (r() - 0.5) * amp * 2 }));
    if (closed) {
      // Overshoot the start a touch, the way a pen stroke closes a loop.
      j.push({ x: j[0].x + (r() - 0.5) * amp * 3, y: j[0].y + (r() - 0.5) * amp * 3 });
      if (j.length > 2) j.push({ x: j[1].x + (r() - 0.5) * amp, y: j[1].y + (r() - 0.5) * amp });
    }
    d += smoothPath(j, false);
  }
  return d;
}

function arcPoints(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): Vec[] {
  const out: Vec[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return out;
}
const cornerRadius = (w: number, h: number) => Math.min(14, w / 4, h / 4);

/** A shape's outline as points in its own top-left frame (used for the sketchy look and the minimap). */
export function outlinePoints(kind: ShapeKind, w: number, h: number, round: boolean): Vec[] {
  const P = Math.PI;
  switch (kind) {
    case "ellipse":
      return arcPoints(w / 2, h / 2, w / 2, h / 2, 0, P * 2, 36).slice(0, -1);
    case "diamond":
      return [{ x: w / 2, y: 0 }, { x: w, y: h / 2 }, { x: w / 2, y: h }, { x: 0, y: h / 2 }];
    case "terminator": {
      const r = Math.min(h / 2, w / 2);
      return [...arcPoints(w - r, h / 2, r, h / 2, -P / 2, P / 2, 10), ...arcPoints(r, h / 2, r, h / 2, P / 2, (P * 3) / 2, 10)];
    }
    case "parallelogram": {
      const k = Math.min(w * 0.2, h * 0.5);
      return [{ x: k, y: 0 }, { x: w, y: 0 }, { x: w - k, y: h }, { x: 0, y: h }];
    }
    case "document": {
      const a = Math.min(10, h * 0.12);
      const wave: Vec[] = [];
      for (let i = 0; i <= 16; i++) {
        const x = w - (w * i) / 16;
        wave.push({ x, y: h - a + Math.sin(((w - x) / w) * P * 2) * a });
      }
      return [{ x: 0, y: 0 }, { x: w, y: 0 }, ...wave];
    }
    case "cylinder": {
      const ry = Math.min(14, h * 0.18);
      return [...arcPoints(w / 2, ry, w / 2, ry, P, P * 2, 12), ...arcPoints(w / 2, h - ry, w / 2, ry, 0, P, 12)];
    }
    default: {
      if (!round || kind === "text") return [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
      const r = kind === "sticky" ? 6 : cornerRadius(w, h);
      return [
        ...arcPoints(w - r, r, r, r, -P / 2, 0, 3),
        ...arcPoints(w - r, h - r, r, r, 0, P / 2, 3),
        ...arcPoints(r, h - r, r, r, P / 2, P, 3),
        ...arcPoints(r, r, r, r, P, (P * 3) / 2, 3),
      ];
    }
  }
}

/** Exact outline path of a shape in its top-left frame, plus any interior detail (a cylinder's rim). */
export function shapePath(kind: ShapeKind, w: number, h: number, round: boolean): { body: string; detail?: string } {
  switch (kind) {
    case "ellipse":
      return { body: `M0 ${f(h / 2)}A${f(w / 2)} ${f(h / 2)} 0 1 1 ${f(w)} ${f(h / 2)}A${f(w / 2)} ${f(h / 2)} 0 1 1 0 ${f(h / 2)}Z` };
    case "diamond":
      return { body: `M${f(w / 2)} 0L${f(w)} ${f(h / 2)}L${f(w / 2)} ${f(h)}L0 ${f(h / 2)}Z` };
    case "terminator": {
      const r = Math.min(h / 2, w / 2);
      return { body: `M${f(r)} 0H${f(w - r)}A${f(r)} ${f(h / 2)} 0 0 1 ${f(w - r)} ${f(h)}H${f(r)}A${f(r)} ${f(h / 2)} 0 0 1 ${f(r)} 0Z` };
    }
    case "parallelogram": {
      const k = Math.min(w * 0.2, h * 0.5);
      return { body: `M${f(k)} 0H${f(w)}L${f(w - k)} ${f(h)}H0Z` };
    }
    case "document": {
      const a = Math.min(10, h * 0.12);
      return { body: `M0 0H${f(w)}V${f(h - a)}C${f(w * 0.72)} ${f(h - a * 3.2)} ${f(w * 0.3)} ${f(h + a * 1.6)} 0 ${f(h - a)}Z` };
    }
    case "cylinder": {
      const ry = Math.min(14, h * 0.18);
      return {
        body: `M0 ${f(ry)}A${f(w / 2)} ${f(ry)} 0 0 1 ${f(w)} ${f(ry)}V${f(h - ry)}A${f(w / 2)} ${f(ry)} 0 0 1 0 ${f(h - ry)}Z`,
        detail: `M0 ${f(ry)}A${f(w / 2)} ${f(ry)} 0 0 0 ${f(w)} ${f(ry)}`,
      };
    }
    default: {
      const r = !round || kind === "text" ? 0 : kind === "sticky" ? 6 : cornerRadius(w, h);
      if (!r) return { body: `M0 0H${f(w)}V${f(h)}H0Z` };
      return { body: `M${f(r)} 0H${f(w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(w)} ${f(r)}V${f(h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(w - r)} ${f(h)}H${f(r)}A${f(r)} ${f(r)} 0 0 1 0 ${f(h - r)}V${f(r)}A${f(r)} ${f(r)} 0 0 1 ${f(r)} 0Z` };
    }
  }
}

/** A polyline with its corners rounded off (elbow connectors). */
export function roundedPath(pts: Vec[], r: number): string {
  if (!pts.length) return "";
  let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1];
    const p = pts[i];
    const p1 = pts[i + 1];
    const rr = Math.min(r, dist(p, p0) / 2, dist(p1, p) / 2);
    const a = add(p, mul(norm(sub(p0, p)), rr));
    const b = add(p, mul(norm(sub(p1, p)), rr));
    d += `L${f(a.x)} ${f(a.y)}Q${f(p.x)} ${f(p.y)} ${f(b.x)} ${f(b.y)}`;
  }
  const last = pts[pts.length - 1];
  return d + `L${f(last.x)} ${f(last.y)}`;
}

/** A cubic bezier from a to b leaving along `na` and arriving along `nb` (both pointing away from their end). */
export function bezierPath(a: Vec, na: Vec, b: Vec, nb: Vec, stiffness = 0.45): { d: string; c1: Vec; c2: Vec } {
  const k = clamp(dist(a, b) * stiffness, 24, 220);
  const c1 = add(a, mul(na, k));
  const c2 = add(b, mul(nb, k));
  return { d: `M${f(a.x)} ${f(a.y)}C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(b.x)} ${f(b.y)}`, c1, c2 };
}
export function cubicAt(a: Vec, c1: Vec, c2: Vec, b: Vec, t: number): Vec {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
    y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
  };
}

/** Drops repeated points and the middle of straight runs. */
function simplify(pts: Vec[]): Vec[] {
  const out: Vec[] = [];
  for (const p of pts) {
    if (out.length && dist(out[out.length - 1], p) < 0.5) continue;
    out.push(p);
    while (out.length >= 3) {
      const [a, b, c] = out.slice(-3);
      const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      if (Math.abs(cross) > 0.5) break;
      out.splice(out.length - 2, 1);
    }
  }
  return out;
}
/** Does an axis-aligned segment pass through the inside of a box? */
function segmentHitsBox(a: Vec, b: Vec, box: Box): boolean {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  return x1 > box.x && x0 < box.x + box.w && y1 > box.y && y0 < box.y + box.h;
}
const axisOf = (v: Vec): Vec => (Math.abs(v.x) >= Math.abs(v.y) ? { x: Math.sign(v.x) || 1, y: 0 } : { x: 0, y: Math.sign(v.y) || 1 });

/**
 * Orthogonal routing between two ends. Each end first steps out along its side's normal,
 * then a handful of candidate routes (through the middle, around either box, or a single
 * corner) are scored by length, bends, doubling back, and crossings through either end
 * shape. The cheapest wins.
 */
export function elbowRoute(a: Vec, na: Vec, b: Vec, nb: Vec, boxA?: Box, boxB?: Box, m = 22, obstacles: Box[] = []): Vec[] {
  const ua = axisOf(na);
  const ub = axisOf(nb);
  const p1 = add(a, mul(ua, m));
  const p2 = add(b, mul(ub, m));
  const boxes = [boxA, boxB].filter((x): x is Box => !!x);
  const all = unionBoxes([...boxes, boundsOfPoints([p1, p2])]) ?? boundsOfPoints([p1, p2]);
  const hitA = boxA ? inflate(boxA, m / 2 - 1) : null;
  const hitB = boxB ? inflate(boxB, m / 2 - 1) : null;
  // Other shapes near the route are avoided too (more softly than the end shapes).
  const near = obstacles.filter((o) => boxesOverlap(o, inflate(all, m)));
  const softHits = near.map((o) => inflate(o, m / 2 - 1));

  const score = (mid: Vec[]): { pts: Vec[]; score: number } => {
    // Score the raw route: a→p1 and p2→b are the stubs, which may touch their own shape;
    // every segment between them must stay clear.
    const raw = [a, ...mid, b];
    let sc = 0;
    for (let i = 0; i < raw.length - 1; i++) {
      const p = raw[i], q = raw[i + 1];
      sc += Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
      const stub = i === 0 || i === raw.length - 2;
      if (!stub && hitA && segmentHitsBox(p, q, hitA)) sc += 10000;
      if (!stub && hitB && segmentHitsBox(p, q, hitB)) sc += 10000;
      for (const o of softHits) if (segmentHitsBox(p, q, o)) sc += 3000;
      if (Math.abs(q.x - p.x) > 0.5 && Math.abs(q.y - p.y) > 0.5) sc += 50000; // never diagonal
    }
    const pts = simplify(raw);
    sc += (pts.length - 2) * 18;
    // Doubling straight back over the stub looks broken.
    if (pts.length > 2) {
      const d1 = norm(sub(pts[1], pts[0]));
      if (d1.x * ua.x + d1.y * ua.y < -0.5) sc += 4000;
      const dn = norm(sub(pts[pts.length - 1], pts[pts.length - 2]));
      if (dn.x * ub.x + dn.y * ub.y > 0.5) sc += 4000;
    }
    return { pts, score: sc };
  };
  const search = (xs: number[], ys: number[], extra: boolean) => {
    const cands: Vec[][] = [];
    for (const x of xs) cands.push([p1, { x, y: p1.y }, { x, y: p2.y }, p2]);
    for (const y of ys) cands.push([p1, { x: p1.x, y }, { x: p2.x, y }, p2]);
    cands.push([p1, { x: p1.x, y: p2.y }, p2], [p1, { x: p2.x, y: p1.y }, p2]);
    // Five-segment escapes: out along the normal, around, and in.
    for (const x of extra ? xs : xs.slice(1)) for (const y of extra ? ys : ys.slice(1)) {
      cands.push([p1, { x: p1.x, y }, { x, y }, { x, y: p2.y }, p2]);
      cands.push([p1, { x, y: p1.y }, { x, y }, { x: p2.x, y }, p2]);
    }
    let best = { pts: [a, p1, p2, b], score: Infinity };
    for (const mid of cands) {
      const r = score(mid);
      if (r.score < best.score) best = r;
    }
    return best;
  };
  // Cheap pass first: through the middle or around the two end shapes.
  const base = search([(p1.x + p2.x) / 2, all.x - m, all.x + all.w + m], [(p1.y + p2.y) / 2, all.y - m, all.y + all.h + m], false);
  if (base.score < 3000 || !near.length) return base.pts;
  // Something is in the way: also try lanes beside the nearest obstacles.
  const c = boxCenter(all);
  const lanes = [...near].sort((o1, o2) => dist(boxCenter(o1), c) - dist(boxCenter(o2), c)).slice(0, 4);
  const xs = [(p1.x + p2.x) / 2, all.x - m, all.x + all.w + m, p1.x, p2.x, ...lanes.flatMap((o) => [o.x - m, o.x + o.w + m])];
  const ys = [(p1.y + p2.y) / 2, all.y - m, all.y + all.h + m, p1.y, p2.y, ...lanes.flatMap((o) => [o.y - m, o.y + o.h + m])];
  const wide = search(xs, ys, true);
  return wide.score < base.score ? wide.pts : base.pts;
}

/** The point at a share of a polyline's length. */
export function pointAlong(pts: Vec[], share: number): Vec {
  if (pts.length < 2) return pts[0] ?? { x: 0, y: 0 };
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += dist(pts[i - 1], pts[i]);
  let left = total * share;
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i]);
    if (left <= d) return add(pts[i - 1], mul(sub(pts[i], pts[i - 1]), d ? left / d : 0));
    left -= d;
  }
  return pts[pts.length - 1];
}
function distToSegment(p: Vec, a: Vec, b: Vec): number {
  const ab = sub(b, a);
  const t = clamp(((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / Math.max(1e-9, ab.x * ab.x + ab.y * ab.y), 0, 1);
  return dist(p, add(a, mul(ab, t)));
}
export function distToPolyline(p: Vec, pts: Vec[]): number {
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) d = Math.min(d, distToSegment(p, pts[i - 1], pts[i]));
  return d;
}

/* ------------------------------------------------------------------------------------ */
/* Connector geometry                                                                   */
/* ------------------------------------------------------------------------------------ */

export type ConnectorGeometry = { d: string; points: Vec[]; start: Vec; end: Vec; startDir: Vec; endDir: Vec; mid: Vec };
type EndInfo = { p: Vec; n: Vec | null; box?: Box };
const END_GAP = 5;

function refPoint(e: Endpoint, shapes: Map<string, Shape>): Vec {
  const s = e.shape ? shapes.get(e.shape) : undefined;
  return s ? boxCenter(s) : { x: e.x, y: e.y };
}
function endInfo(e: Endpoint, other: Vec, route: Route, shapes: Map<string, Shape>): EndInfo {
  const s = e.shape ? shapes.get(e.shape) : undefined;
  if (!s) return { p: { x: e.x, y: e.y }, n: null };
  const box = shapeBounds(s);
  if (e.side) return { p: sidePoint(s, e.side, END_GAP), n: sideNormal(s, e.side), box };
  if (route === "straight") {
    const p = boundaryPoint(s, other, END_GAP);
    return { p, n: norm(sub(p, boxCenter(s))), box };
  }
  const side = facingSide(s, other);
  return { p: sidePoint(s, side, END_GAP), n: sideNormal(s, side), box };
}

/** Where a connector runs right now, given the shapes it is bound to. */
/** `obstacles`: other shapes an elbow route should steer around (the two end shapes are skipped). */
export function connectorGeometry(c: Connector, shapes: Map<string, Shape>, obstacles?: { id: string; box: Box }[]): ConnectorGeometry {
  const A = endInfo(c.from, refPoint(c.to, shapes), c.route, shapes);
  const B = endInfo(c.to, refPoint(c.from, shapes), c.route, shapes);
  const toward = norm(sub(B.p, A.p));
  const na = A.n ?? (c.route === "elbow" ? axisOf(sub(B.p, A.p)) : toward);
  const nb = B.n ?? (c.route === "elbow" ? axisOf(sub(A.p, B.p)) : mul(toward, -1));
  let d: string;
  let points: Vec[];
  let startDir: Vec;
  let endDir: Vec;
  if (c.route === "curved" && dist(A.p, B.p) > 1) {
    const bz = bezierPath(A.p, na, B.p, nb);
    d = bz.d;
    points = Array.from({ length: 25 }, (_, i) => cubicAt(A.p, bz.c1, bz.c2, B.p, i / 24));
    startDir = norm(sub(A.p, bz.c1));
    endDir = norm(sub(B.p, bz.c2));
  } else if (c.route === "elbow" && dist(A.p, B.p) > 1) {
    const obs = obstacles ? obstacles.filter((o) => o.id !== c.from.shape && o.id !== c.to.shape).map((o) => o.box) : [];
    points = elbowRoute(A.p, na, B.p, nb, A.box, B.box, 22, obs);
    d = roundedPath(points, 10);
    startDir = norm(sub(points[0], points[1]));
    endDir = norm(sub(points[points.length - 1], points[points.length - 2]));
  } else {
    points = [A.p, B.p];
    d = `M${f(A.p.x)} ${f(A.p.y)}L${f(B.p.x)} ${f(B.p.y)}`;
    startDir = mul(toward, -1);
    endDir = toward;
  }
  if (!len(startDir)) startDir = { x: -1, y: 0 };
  if (!len(endDir)) endDir = { x: 1, y: 0 };
  return { d, points, start: A.p, end: B.p, startDir, endDir, mid: pointAlong(points, 0.5) };
}

/** An arrowhead or dot at a tip, pointing along `dir`. */
export function headPath(tip: Vec, dir: Vec, head: Head, sw: number): string {
  if (head === "none") return "";
  if (head === "dot") {
    const r = 2.5 + sw;
    return `M${f(tip.x - r)} ${f(tip.y)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`;
  }
  const size = 7 + sw * 2;
  const base = sub(tip, mul(dir, size));
  const perp = { x: -dir.y, y: dir.x };
  const l = add(base, mul(perp, size * 0.55));
  const r = sub(base, mul(perp, size * 0.55));
  return `M${f(tip.x)} ${f(tip.y)}L${f(l.x)} ${f(l.y)}L${f(r.x)} ${f(r.y)}Z`;
}

/* ------------------------------------------------------------------------------------ */
/* Text                                                                                 */
/* ------------------------------------------------------------------------------------ */

export const LINE_HEIGHT = 1.3;
let measureCtx: CanvasRenderingContext2D | null | undefined;
let measureFamily = "sans-serif";
/** Width of a run of text in px, measured on a shared canvas in the page's font. */
export function textWidth(text: string, size: number, weight = 500): number {
  if (measureCtx === undefined) {
    measureCtx = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
    if (typeof document !== "undefined") measureFamily = getComputedStyle(document.body).fontFamily || measureFamily;
  }
  if (!measureCtx) return text.length * size * 0.56;
  measureCtx.font = `${weight} ${size}px ${measureFamily}`;
  return measureCtx.measureText(text).width;
}
/** Greedy word wrap; words longer than a line are broken by character. */
export function wrapText(text: string, maxW: number, size: number, weight = 500): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    if (!para) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of para.split(/(\s+)/)) {
      if (!word) continue;
      const tryLine = line + word;
      if (textWidth(tryLine.trimEnd(), size, weight) <= maxW || !line.trim()) {
        if (textWidth(word, size, weight) > maxW && !line.trim()) {
          // A single over-long word: break it.
          let chunk = line;
          for (const ch of word) {
            if (textWidth(chunk + ch, size, weight) > maxW && chunk) {
              lines.push(chunk);
              chunk = "";
            }
            chunk += ch;
          }
          line = chunk;
        } else line = tryLine;
      } else {
        lines.push(line.trimEnd());
        line = word.trimStart();
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}
/** The box a text shape needs for its (unwrapped) lines. */
export function measureTextBox(text: string, size: number): { w: number; h: number } {
  const lines = (text || " ").split("\n");
  const w = Math.max(...lines.map((l) => textWidth(l || " ", size)));
  return { w: Math.ceil(w + 12), h: Math.ceil(lines.length * size * LINE_HEIGHT + 8) };
}

/* ------------------------------------------------------------------------------------ */
/* Freehand ink                                                                         */
/* ------------------------------------------------------------------------------------ */

/**
 * Turns sampled [x, y, pressure] points into a filled outline whose width follows the
 * pressure (from a pen, or derived from speed for mouse and touch) and tapers at both ends.
 */
export function freehandPath(pts: number[][], size: number): string {
  if (!pts.length) return "";
  if (pts.length < 3) {
    const [x, y] = pts[0];
    const r = size / 2;
    return `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`;
  }
  const n = pts.length;
  const P = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const taper = Math.min(1, (i + 1) / 5, (n - i) / 5);
    return { x: (a[0] + 2 * p[0] + b[0]) / 4, y: (a[1] + 2 * p[1] + b[1]) / 4, w: (size * (0.35 + 0.65 * (p[2] ?? 0.5)) * (0.35 + 0.65 * taper)) / 2 };
  });
  const left: Vec[] = [];
  const right: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)];
    const b = P[Math.min(n - 1, i + 1)];
    const d = norm({ x: b.x - a.x, y: b.y - a.y });
    const nrm = { x: -d.y, y: d.x };
    left.push({ x: P[i].x + nrm.x * P[i].w, y: P[i].y + nrm.y * P[i].w });
    right.push({ x: P[i].x - nrm.x * P[i].w, y: P[i].y - nrm.y * P[i].w });
  }
  return smoothPath([...left, ...right.reverse()], true);
}

/* ------------------------------------------------------------------------------------ */
/* Documents                                                                            */
/* ------------------------------------------------------------------------------------ */

let idSeq = 0;
export function uid(prefix = "s"): string {
  idSeq += 1;
  return `${prefix}_${Date.now().toString(36)}${idSeq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
export const DEFAULT_STYLE: ShapeStyle = { fill: "none", stroke: "foreground", strokeWidth: 2, dash: "solid", round: true, fontSize: 18, opacity: 1, sketchy: false };
export const emptyDoc = (): Doc => ({ version: 1, shapes: [], connectors: [] });

/** Sensible styles per kind: stickies are filled and unstroked, text has no box. */
export function styleFor(kind: ShapeKind, base: ShapeStyle = DEFAULT_STYLE): ShapeStyle {
  if (kind === "sticky") return { ...base, fill: base.fill === "none" ? "chart-3" : base.fill, stroke: "none", dash: "solid" };
  if (kind === "text") return { ...base, fill: "none", stroke: base.stroke === "none" ? "foreground" : base.stroke };
  return { ...base };
}
export function createShape(kind: ShapeKind, box: Box, opts: { text?: string; style?: Partial<ShapeStyle>; id?: string } = {}): Shape {
  return { id: opts.id ?? uid("s"), kind, x: box.x, y: box.y, w: box.w, h: box.h, rotation: 0, text: opts.text ?? "", style: { ...styleFor(kind), ...opts.style } };
}
export function createConnector(from: Endpoint, to: Endpoint, opts: Partial<Omit<Connector, "from" | "to" | "style">> & { style?: Partial<ShapeStyle> } = {}): Connector {
  return { id: opts.id ?? uid("c"), from, to, route: opts.route ?? "elbow", head: opts.head ?? "arrow", tail: opts.tail ?? "none", label: opts.label ?? "", style: { ...DEFAULT_STYLE, ...opts.style } };
}
export const shapeMap = (doc: Doc) => new Map(doc.shapes.map((s) => [s.id, s] as const));

/** All shapes and connector points: the drawing's extent. */
export function docBounds(doc: Doc): Box | null {
  const map = shapeMap(doc);
  const boxes = doc.shapes.map(shapeBounds);
  for (const c of doc.connectors) boxes.push(boundsOfPoints(connectorGeometry(c, map).points));
  return unionBoxes(boxes);
}

/** Removes items; connectors bound to a removed shape keep their current end as a free point. */
export function deleteFromDoc(doc: Doc, ids: Set<string>): Doc {
  const map = shapeMap(doc);
  const shapes = doc.shapes.filter((s) => !ids.has(s.id) || s.locked);
  const kept = new Set(shapes.map((s) => s.id));
  const connectors = doc.connectors
    .filter((c) => !ids.has(c.id))
    .map((c) => {
      const fromGone = c.from.shape && !kept.has(c.from.shape);
      const toGone = c.to.shape && !kept.has(c.to.shape);
      if (!fromGone && !toGone) return c;
      const g = connectorGeometry(c, map);
      return { ...c, from: fromGone ? { x: g.start.x, y: g.start.y } : c.from, to: toGone ? { x: g.end.x, y: g.end.y } : c.to };
    });
  return { ...doc, shapes, connectors };
}

/**
 * Copies the chosen shapes and connectors with fresh ids, offset by `offset`. Connectors
 * between two copied shapes come along even when not chosen themselves; groups are
 * re-keyed so a copy is its own group.
 */
export function cloneItems(doc: Doc, ids: Set<string>, offset: Vec): { shapes: Shape[]; connectors: Connector[] } {
  const idMap = new Map<string, string>();
  const groupMap = new Map<string, string>();
  const shapes = doc.shapes
    .filter((s) => ids.has(s.id))
    .map((s) => {
      const id = uid("s");
      idMap.set(s.id, id);
      let group = s.group;
      if (group) {
        if (!groupMap.has(group)) groupMap.set(group, uid("g"));
        group = groupMap.get(group);
      }
      return { ...s, id, group, locked: false, x: s.x + offset.x, y: s.y + offset.y };
    });
  const moveEnd = (e: Endpoint): Endpoint => {
    if (e.shape && idMap.has(e.shape)) return { ...e, shape: idMap.get(e.shape), x: e.x + offset.x, y: e.y + offset.y };
    if (e.shape) return e;
    return { x: e.x + offset.x, y: e.y + offset.y };
  };
  const connectors = doc.connectors
    .filter((c) => ids.has(c.id) || (c.from.shape && idMap.has(c.from.shape) && c.to.shape && idMap.has(c.to.shape)))
    .map((c) => ({ ...c, id: uid("c"), from: moveEnd(c.from), to: moveEnd(c.to) }));
  return { shapes, connectors };
}

const isObj = (u: unknown): u is Record<string, unknown> => typeof u === "object" && u !== null && !Array.isArray(u);
const isNum = (u: unknown): u is number => typeof u === "number" && Number.isFinite(u);
const isStr = (u: unknown): u is string => typeof u === "string";
const oneOf = <T extends string>(u: unknown, list: readonly T[], fallback: T): T => (isStr(u) && (list as readonly string[]).includes(u) ? (u as T) : fallback);

function parseStyle(u: unknown): ShapeStyle {
  const o = isObj(u) ? u : {};
  return {
    fill: oneOf(o.fill, COLOR_TOKENS, DEFAULT_STYLE.fill),
    stroke: oneOf(o.stroke, COLOR_TOKENS, DEFAULT_STYLE.stroke),
    strokeWidth: isNum(o.strokeWidth) ? clamp(o.strokeWidth, 0.5, 16) : DEFAULT_STYLE.strokeWidth,
    dash: oneOf(o.dash, ["solid", "dashed", "dotted"] as const, "solid"),
    round: typeof o.round === "boolean" ? o.round : true,
    fontSize: isNum(o.fontSize) ? clamp(o.fontSize, 8, 96) : DEFAULT_STYLE.fontSize,
    opacity: isNum(o.opacity) ? clamp(o.opacity, 0.1, 1) : 1,
    sketchy: o.sketchy === true,
  };
}
function parseEnd(u: unknown): Endpoint | null {
  if (!isObj(u) || !isNum(u.x) || !isNum(u.y)) return null;
  const e: Endpoint = { x: u.x, y: u.y };
  if (isStr(u.shape)) e.shape = u.shape;
  if (isStr(u.side) && (SIDES as string[]).includes(u.side)) e.side = u.side as Side;
  return e;
}
/** Validates untrusted JSON into a document; returns null when it is not one. */
export function parseDoc(u: unknown): Doc | null {
  if (!isObj(u) || !Array.isArray(u.shapes)) return null;
  const shapes: Shape[] = [];
  for (const s of u.shapes) {
    if (!isObj(s) || !isStr(s.id) || !isNum(s.x) || !isNum(s.y) || !isNum(s.w) || !isNum(s.h)) continue;
    const kind = oneOf(s.kind, SHAPE_KINDS, "rect");
    const shape: Shape = { id: s.id, kind, x: s.x, y: s.y, w: Math.max(1, s.w), h: Math.max(1, s.h), rotation: isNum(s.rotation) ? s.rotation : 0, text: isStr(s.text) ? s.text : "", style: parseStyle(s.style) };
    if (s.locked === true) shape.locked = true;
    if (isStr(s.group)) shape.group = s.group;
    if (Array.isArray(s.points)) {
      shape.points = s.points.filter((p): p is number[] => Array.isArray(p) && p.length >= 2 && p.every(isNum));
      shape.pw = isNum(s.pw) ? s.pw : shape.w;
      shape.ph = isNum(s.ph) ? s.ph : shape.h;
    }
    shapes.push(shape);
  }
  const ids = new Set(shapes.map((s) => s.id));
  const connectors: Connector[] = [];
  for (const c of Array.isArray(u.connectors) ? u.connectors : []) {
    if (!isObj(c) || !isStr(c.id)) continue;
    const from = parseEnd(c.from);
    const to = parseEnd(c.to);
    if (!from || !to) continue;
    if (from.shape && !ids.has(from.shape)) delete from.shape;
    if (to.shape && !ids.has(to.shape)) delete to.shape;
    connectors.push({
      id: c.id,
      from,
      to,
      route: oneOf(c.route, ["straight", "curved", "elbow"] as const, "straight"),
      head: oneOf(c.head, ["none", "arrow", "dot"] as const, "arrow"),
      tail: oneOf(c.tail, ["none", "arrow", "dot"] as const, "none"),
      label: isStr(c.label) ? c.label : "",
      style: parseStyle(c.style),
    });
  }
  return { version: 1, shapes, connectors };
}

/* ------------------------------------------------------------------------------------ */
/* Export                                                                               */
/* ------------------------------------------------------------------------------------ */

const EXPORT_PROPS = ["fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "opacity", "font-family", "font-size", "font-weight", "text-anchor", "dominant-baseline"];

/** Copies resolved colours and text styles onto a cloned SVG tree, so it stands alone without CSS variables. */
function inlineComputed(src: Element, dst: Element) {
  const cs = getComputedStyle(src);
  for (const p of EXPORT_PROPS) {
    const v = cs.getPropertyValue(p);
    if (v) dst.setAttribute(p, v);
  }
  dst.removeAttribute("class");
  dst.removeAttribute("tabindex");
  dst.removeAttribute("style");
  const t = cs.getPropertyValue("transform");
  if (t && t !== "none" && src.tagName.toLowerCase() === "g" && !src.getAttribute("transform")) dst.setAttribute("transform", t);
  for (let i = 0; i < src.children.length; i++) {
    const s = src.children[i];
    const d = dst.children[i];
    if (s && d) inlineComputed(s, d);
  }
}
/** A standalone SVG string of a content layer, cropped to `bounds`. */
export function exportSvgMarkup(content: SVGGElement, bounds: Box, background: string, pad = 32): string {
  const b = inflate(bounds, pad);
  const clone = content.cloneNode(true) as SVGGElement;
  inlineComputed(content, clone);
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("xmlns", ns);
  svg.setAttribute("viewBox", `${f(b.x)} ${f(b.y)} ${f(b.w)} ${f(b.h)}`);
  svg.setAttribute("width", String(Math.ceil(b.w)));
  svg.setAttribute("height", String(Math.ceil(b.h)));
  const bg = document.createElementNS(ns, "rect");
  bg.setAttribute("x", String(b.x));
  bg.setAttribute("y", String(b.y));
  bg.setAttribute("width", String(b.w));
  bg.setAttribute("height", String(b.h));
  bg.setAttribute("fill", background);
  svg.appendChild(bg);
  svg.appendChild(clone);
  return new XMLSerializer().serializeToString(svg);
}
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Rasterises SVG markup through an <img> and a canvas. */
export function svgToPng(markup: string, w: number, h: number, scale = 2): Promise<Blob | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(w * scale);
      canvas.height = Math.ceil(h * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((b) => resolve(b), "image/png");
    };
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  });
}

/* ------------------------------------------------------------------------------------ */
/* Hooks                                                                                */
/* ------------------------------------------------------------------------------------ */

export type HistoryApi<T> = {
  /** Replace the value. "record" adds an undo step (merged with the last one if `key` repeats within 800ms); "silent" does not. */
  set: (next: T, mode?: "record" | "silent", key?: string) => void;
  /** Start a gesture: changes until end() become one undo step. */
  begin: () => void;
  end: () => void;
  /** Abandon the gesture and restore its starting value. */
  cancel: () => void;
  undo: () => boolean;
  redo: () => boolean;
  /** Replace the value and forget the history. */
  reset: (v: T) => void;
  get: () => T;
  canUndo: () => boolean;
  canRedo: () => boolean;
};

/** Undo/redo over immutable snapshots. */
export function useHistory<T>(initial: T | (() => T)): [T, HistoryApi<T>] {
  const [value, setValue] = useState(initial);
  const r = useRef({ value, past: [] as T[], future: [] as T[], key: "", at: 0, pending: null as { v: T } | null });
  const api = useMemo<HistoryApi<T>>(() => {
    const s = r.current;
    const apply = (v: T) => {
      s.value = v;
      setValue(v);
    };
    return {
      set(next, mode = "record", key) {
        if (next === s.value) return;
        if (mode === "record" && !s.pending) {
          const now = performance.now();
          if (!(key && key === s.key && now - s.at < 800)) {
            s.past.push(s.value);
            if (s.past.length > 300) s.past.shift();
          }
          s.key = key ?? "";
          s.at = now;
          s.future = [];
        }
        apply(next);
      },
      begin() {
        if (!s.pending) s.pending = { v: s.value };
      },
      end() {
        const p = s.pending;
        s.pending = null;
        if (p && p.v !== s.value) {
          s.past.push(p.v);
          s.future = [];
          s.key = "";
        }
      },
      cancel() {
        const p = s.pending;
        s.pending = null;
        if (p) apply(p.v);
      },
      undo() {
        s.pending = null;
        const prev = s.past.pop();
        if (prev === undefined) return false;
        s.future.push(s.value);
        s.key = "";
        apply(prev);
        return true;
      },
      redo() {
        const next = s.future.pop();
        if (next === undefined) return false;
        s.past.push(s.value);
        s.key = "";
        apply(next);
        return true;
      },
      reset(v) {
        s.past = [];
        s.future = [];
        s.pending = null;
        apply(v);
      },
      get: () => s.value,
      canUndo: () => s.past.length > 0,
      canRedo: () => s.future.length > 0,
    };
  }, []);
  return [value, api];
}

/** A polite live region; `announce` re-speaks even an identical message. */
export function useAnnouncer(): [ReactNode, (message: string) => void] {
  const [msg, setMsg] = useState("");
  const flip = useRef(false);
  const announce = useCallback((m: string) => {
    flip.current = !flip.current;
    setMsg(m + (flip.current ? "​" : ""));
  }, []);
  const node = (
    <div aria-live="polite" role="status" className="sr-only">
      {msg}
    </div>
  );
  return [node, announce];
}

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");
const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type PanZoomOptions = {
  minZoom?: number;
  maxZoom?: number;
  initial?: Camera;
  /** Called when a pinch or a middle/space pan takes over, so the host can cancel its own gesture. */
  onGestureStart?: () => void;
};
export type PanZoom = {
  ref: RefObject<HTMLDivElement | null>;
  /** Camera for rendering (updated once per frame). */
  camera: Camera;
  /** The live camera, for maths inside event handlers. */
  cam: RefObject<Camera>;
  size: { w: number; h: number };
  setCamera: (next: Camera | ((c: Camera) => Camera)) => void;
  toWorld: (clientX: number, clientY: number) => Vec;
  zoomAt: (factor: number, clientX?: number, clientY?: number) => void;
  /** Animated zoom by preset steps around the centre: +1 in, -1 out. */
  zoomStep: (dir: 1 | -1) => void;
  zoomTo: (z: number) => void;
  fitTo: (b: Box | null, pad?: number, animate?: boolean, maxZ?: number) => void;
  /** Gently bring a world box into view if it is outside. */
  reveal: (b: Box) => void;
  /** Pan with this pointer until it is released; touch and pen glide on afterwards. */
  startPan: (e: { pointerId: number; clientX: number; clientY: number; pointerType: string }) => void;
  panning: boolean;
  spaceHeld: boolean;
};

const ZOOM_STEPS = [0.1, 0.15, 0.25, 0.33, 0.5, 0.67, 0.8, 1, 1.25, 1.5, 2, 3, 4, 6, 8];

/**
 * An infinite-canvas camera for a container: two-finger scroll pans (once the board has
 * focus, so page scroll is not trapped), ctrl/cmd+wheel and trackpad pinch zoom to the
 * cursor, touch pinch zooms and pans, the middle button or space+drag pans, and touch
 * pans glide to a stop. Attach `ref` to the container.
 */
export function usePanZoom({ minZoom = 0.1, maxZoom = 8, initial = { x: 0, y: 0, z: 1 }, onGestureStart }: PanZoomOptions = {}): PanZoom {
  const ref = useRef<HTMLDivElement>(null);
  const [camera, setCam] = useState<Camera>(initial);
  const cam = useRef<Camera>(initial);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [panning, setPanning] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const space = useRef(false);
  const frame = useRef(0);
  const anim = useRef(0);
  const panEnd = useRef<(() => void) | null>(null);
  const opts = useRef({ minZoom, maxZoom, onGestureStart });
  opts.current = { minZoom, maxZoom, onGestureStart };

  const setCamera = useCallback((next: Camera | ((c: Camera) => Camera)) => {
    cam.current = typeof next === "function" ? next(cam.current) : next;
    if (!frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        setCam(cam.current);
      });
  }, []);
  const clampZ = (z: number) => clamp(z, opts.current.minZoom, opts.current.maxZoom);
  const stopAnim = () => cancelAnimationFrame(anim.current);

  const toWorld = useCallback((cx: number, cy: number): Vec => {
    const r = ref.current?.getBoundingClientRect();
    const c = cam.current;
    return { x: (cx - (r?.left ?? 0) - c.x) / c.z, y: (cy - (r?.top ?? 0) - c.y) / c.z };
  }, []);

  const zoomAt = useCallback(
    (factor: number, cx?: number, cy?: number) => {
      const el = ref.current;
      if (!el) return;
      stopAnim();
      const r = el.getBoundingClientRect();
      const px = cx === undefined ? r.width / 2 : cx - r.left;
      const py = cy === undefined ? r.height / 2 : cy - r.top;
      setCamera((c) => {
        const z = clampZ(c.z * factor);
        const k = z / c.z;
        return { z, x: px - (px - c.x) * k, y: py - (py - c.y) * k };
      });
    },
    [setCamera],
  );

  const animateTo = useCallback(
    (target: Camera) => {
      stopAnim();
      if (prefersReducedMotion()) return setCamera(target);
      const from = cam.current;
      const t0 = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / 340);
        const e = 1 - Math.pow(1 - t, 3);
        setCamera({ x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, z: from.z + (target.z - from.z) * e });
        if (t < 1) anim.current = requestAnimationFrame(step);
      };
      anim.current = requestAnimationFrame(step);
    },
    [setCamera],
  );

  const zoomTo = useCallback(
    (z: number) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const c = cam.current;
      const nz = clampZ(z);
      const k = nz / c.z;
      animateTo({ z: nz, x: r.width / 2 - (r.width / 2 - c.x) * k, y: r.height / 2 - (r.height / 2 - c.y) * k });
    },
    [animateTo],
  );
  const zoomStep = useCallback(
    (dir: 1 | -1) => {
      const z = cam.current.z;
      const next = dir > 0 ? ZOOM_STEPS.find((s) => s > z + 0.001) : [...ZOOM_STEPS].reverse().find((s) => s < z - 0.001);
      zoomTo(next ?? z);
    },
    [zoomTo],
  );

  const fitTo = useCallback(
    (b: Box | null, pad = 56, animate = true, maxZ = 1) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const box = b ?? { x: -r.width / 2, y: -r.height / 2, w: r.width, h: r.height };
      const z = clampZ(Math.min((r.width - pad * 2) / Math.max(box.w, 1), (r.height - pad * 2) / Math.max(box.h, 1), maxZ));
      const target = { z, x: r.width / 2 - (box.x + box.w / 2) * z, y: r.height / 2 - (box.y + box.h / 2) * z };
      if (animate) animateTo(target);
      else setCamera(target);
    },
    [animateTo, setCamera],
  );

  const reveal = useCallback(
    (b: Box) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const c = cam.current;
      const view = { x: -c.x / c.z, y: -c.y / c.z, w: r.width / c.z, h: r.height / c.z };
      if (boxContains(inflate(view, -24 / c.z), b)) return;
      const ctr = boxCenter(b);
      animateTo({ z: c.z, x: r.width / 2 - ctr.x * c.z, y: r.height / 2 - ctr.y * c.z });
    },
    [animateTo],
  );

  const startPan = useCallback(
    (e: { pointerId: number; clientX: number; clientY: number; pointerType: string }) => {
      stopAnim();
      panEnd.current?.();
      let lx = e.clientX;
      let ly = e.clientY;
      const samples: { x: number; y: number; t: number }[] = [{ x: lx, y: ly, t: performance.now() }];
      setPanning(true);
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return;
        const dx = ev.clientX - lx;
        const dy = ev.clientY - ly;
        lx = ev.clientX;
        ly = ev.clientY;
        setCamera((c) => ({ ...c, x: c.x + dx, y: c.y + dy }));
        samples.push({ x: lx, y: ly, t: performance.now() });
        if (samples.length > 6) samples.shift();
      };
      const cleanup = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        panEnd.current = null;
        setPanning(false);
      };
      const up = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return;
        cleanup();
        if (e.pointerType === "mouse" || prefersReducedMotion()) return;
        const a = samples[0];
        const b = samples[samples.length - 1];
        const dt = b.t - a.t;
        if (dt <= 0 || performance.now() - b.t > 90) return;
        let vx = (b.x - a.x) / dt;
        let vy = (b.y - a.y) / dt;
        if (Math.hypot(vx, vy) < 0.12) return;
        let last = performance.now();
        const glide = (now: number) => {
          const ms = Math.min(48, now - last);
          last = now;
          setCamera((c) => ({ ...c, x: c.x + vx * ms, y: c.y + vy * ms }));
          const decay = Math.pow(0.9945, ms);
          vx *= decay;
          vy *= decay;
          if (Math.hypot(vx, vy) > 0.015) anim.current = requestAnimationFrame(glide);
        };
        anim.current = requestAnimationFrame(glide);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
      panEnd.current = cleanup;
    },
    [setCamera],
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);

    const onWheel = (e: WheelEvent) => {
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        zoomAt(Math.exp(-e.deltaY * unit * 0.0022), e.clientX, e.clientY);
        return;
      }
      // Plain scrolling only pans once the board has focus, so the page still scrolls past it.
      if (!el.contains(document.activeElement)) return;
      e.preventDefault();
      stopAnim();
      let dx = e.deltaX * unit;
      let dy = e.deltaY * unit;
      if (e.shiftKey && !dx) {
        dx = dy;
        dy = 0;
      }
      setCamera((c) => ({ ...c, x: c.x - dx, y: c.y - dy }));
    };

    const touches = new Map<number, Vec>();
    let pinch: { d: number; c: Vec } | null = null;
    const pinchState = () => {
      const [a, b] = [...touches.values()];
      return { d: Math.max(1, dist(a, b)), c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") {
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (touches.size >= 2) {
          e.stopPropagation();
          if (touches.size === 2) {
            opts.current.onGestureStart?.();
            panEnd.current?.();
            stopAnim();
            pinch = pinchState();
          }
        }
        return;
      }
      if (e.button === 1 || (e.button === 0 && space.current)) {
        if (isTyping(e.target)) return;
        e.stopPropagation();
        e.preventDefault();
        opts.current.onGestureStart?.();
        startPan(e);
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!pinch || touches.size < 2) return;
      const prev = pinch;
      const next = pinchState();
      const r = el.getBoundingClientRect();
      setCamera((c) => {
        const z = clampZ((c.z * next.d) / prev.d);
        const k = z / c.z;
        return { z, x: next.c.x - r.left - (prev.c.x - r.left - c.x) * k, y: next.c.y - r.top - (prev.c.y - r.top - c.y) * k };
      });
      pinch = next;
    };
    const onUp = (e: PointerEvent) => {
      touches.delete(e.pointerId);
      if (touches.size < 2) pinch = null;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== " " || isTyping(e.target) || (e.target instanceof HTMLElement && e.target.closest("button, [role=menuitem], [role=switch]"))) return;
      e.preventDefault();
      if (!space.current) {
        space.current = true;
        setSpaceHeld(true);
      }
    };
    const releaseSpace = () => {
      if (!space.current) return;
      space.current = false;
      setSpaceHeld(false);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " ") releaseSpace();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", onDown, true);
    el.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseSpace);
    return () => {
      ro.disconnect();
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onDown, true);
      el.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseSpace);
      panEnd.current?.();
      cancelAnimationFrame(frame.current);
      cancelAnimationFrame(anim.current);
    };
  }, []);

  return { ref, camera, cam, size, setCamera, toWorld, zoomAt, zoomStep, zoomTo, fitTo, reveal, startPan, panning, spaceHeld };
}

/* ------------------------------------------------------------------------------------ */
/* Shared chrome                                                                        */
/* ------------------------------------------------------------------------------------ */

export const focusRing = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
export const iconButton = cn(
  "relative flex size-10 shrink-0 select-none items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted active:bg-muted disabled:pointer-events-none disabled:opacity-35",
  focusRing,
);
export const floatingPanel = "rounded-xl border bg-popover text-popover-foreground shadow-raised";

/** A dotted grid in screen space that follows the camera; the spacing doubles or halves to stay readable. */
export function DotGrid({ camera, gap = 20 }: { camera: Camera; gap?: number }) {
  const id = useId().replace(/:/g, "");
  let g = gap * camera.z;
  while (g < 14) g *= 2;
  while (g > 56) g /= 2;
  const r = clamp(camera.z, 0.7, 1.25);
  return (
    <>
      <defs>
        <pattern id={`dots${id}`} width={g} height={g} patternUnits="userSpaceOnUse" x={camera.x - g / 2} y={camera.y - g / 2}>
          <circle cx={g / 2} cy={g / 2} r={r} style={{ fill: "color-mix(in oklch, var(--muted-foreground) 38%, transparent)" }} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#dots${id})`} pointerEvents="none" />
    </>
  );
}

/** − 100% + and fit, in a floating pill. */
export function ZoomControls({ zoom, onZoomIn, onZoomOut, onReset, onFit, className }: { zoom: number; onZoomIn: () => void; onZoomOut: () => void; onReset: () => void; onFit: () => void; className?: string }) {
  return (
    <div role="group" aria-label="Zoom" className={cn("flex items-center p-1", floatingPanel, className)}>
      <button type="button" className={iconButton} aria-label="Zoom out" title="Zoom out (Ctrl −)" onClick={onZoomOut}>
        <Minus className="size-4" />
      </button>
      <button type="button" dir="ltr" className={cn(iconButton, "w-14 text-xs font-medium tabular-nums")} aria-label={`Zoom ${Math.round(zoom * 100)} percent, reset to 100`} title="Reset to 100%" onClick={onReset}>
        {Math.round(zoom * 100)}%
      </button>
      <button type="button" className={iconButton} aria-label="Zoom in" title="Zoom in (Ctrl +)" onClick={onZoomIn}>
        <Plus className="size-4" />
      </button>
      <span className="mx-0.5 h-6 w-px bg-border" aria-hidden />
      <button type="button" className={iconButton} aria-label="Zoom to fit" title="Zoom to fit (Shift 1)" onClick={onFit}>
        <Maximize className="size-4" />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------------------------ */
/* Tools                                                                                */
/* ------------------------------------------------------------------------------------ */

export type ToolId = "select" | "hand" | "shape" | "line" | "arrow" | "text" | "sticky" | "draw" | "eraser";
export type ToolSpec = {
  id: ToolId;
  label: string;
  /** Single-letter shortcut. */
  key?: string;
  icon: ComponentType<{ className?: string }>;
  /** For "shape" tools: what to draw, its click size and style. */
  kind?: ShapeKind;
  size?: { w: number; h: number };
  style?: Partial<ShapeStyle>;
  text?: string;
};
export const toolKey = (t: ToolSpec) => (t.kind ? `shape:${t.kind}` : t.id);

export const WHITEBOARD_TOOLS: ToolSpec[] = [
  { id: "select", label: "Select", key: "v", icon: MousePointer2 },
  { id: "hand", label: "Hand", key: "h", icon: Hand },
  { id: "shape", kind: "rect", label: "Rectangle", key: "r", icon: Square },
  { id: "shape", kind: "ellipse", label: "Ellipse", key: "o", icon: Circle },
  { id: "shape", kind: "diamond", label: "Diamond", key: "d", icon: Diamond },
  { id: "line", label: "Line", key: "l", icon: Minus },
  { id: "arrow", label: "Arrow", key: "a", icon: MoveUpRight },
  { id: "text", label: "Text", key: "t", icon: Type },
  { id: "sticky", label: "Sticky note", key: "n", icon: StickyNote },
  { id: "draw", label: "Pen", key: "p", icon: Pencil },
  { id: "eraser", label: "Eraser", key: "e", icon: Eraser },
];

export const KIND_LABEL: Record<ShapeKind, string> = {
  rect: "Rectangle",
  ellipse: "Ellipse",
  diamond: "Diamond",
  text: "Text",
  sticky: "Sticky note",
  draw: "Drawing",
  terminator: "Start / end",
  parallelogram: "Input / output",
  document: "Document",
  cylinder: "Database",
};
const DEG = Math.PI / 180;

/* ------------------------------------------------------------------------------------ */
/* Shape and connector views                                                            */
/* ------------------------------------------------------------------------------------ */

const dashFor = (dash: StrokeStyle, sw: number) => (dash === "dashed" ? `${f(sw * 4)} ${f(sw * 3)}` : dash === "dotted" ? `0.01 ${f(sw * 2.4)}` : undefined);
const textPad = (s: Shape) => (s.kind === "sticky" ? 16 : s.kind === "diamond" ? s.w * 0.22 : s.kind === "parallelogram" ? Math.min(s.w * 0.2, s.h * 0.5) + 8 : s.kind === "terminator" ? s.h * 0.3 + 6 : 12);

type ShapeViewProps = { shape: Shape; sketchy: boolean; fresh: boolean; hideText: boolean; fading: boolean; selected: boolean };

const ShapeView = memo(function ShapeView({ shape, sketchy, fresh, hideText, fading, selected }: ShapeViewProps) {
  const { kind, w, h, style } = shape;
  const sk = sketchy || style.sketchy;
  const sw = style.strokeWidth;
  const stroke = colorVar(style.stroke);
  const fill = kind === "sticky" ? fillVar(style.fill, 44) : fillVar(style.fill);
  const dash = dashFor(style.dash, sw);
  const paths = useMemo(() => shapePath(kind, w, h, style.round), [kind, w, h, style.round]);
  const seed = hashSeed(shape.id);
  const sketch = useMemo(() => {
    if (!sk || kind === "text" || kind === "draw") return null;
    const pts = outlinePoints(kind, w, h, style.round);
    const amp = clamp(Math.min(w, h) * 0.018, 0.8, 2) + sw * 0.18;
    return { fill: sketchPath(pts, true, seed, amp * 0.7, 1), stroke: sketchPath(pts, true, seed + 7, amp, 2) };
  }, [sk, kind, w, h, style.round, seed, sw]);
  const ink = useMemo(() => (kind === "draw" && shape.points ? freehandPath(shape.points, sw * 2.2) : ""), [kind, shape.points, sw]);
  const inkSpine = useMemo(() => (kind === "draw" && shape.points ? smoothPath(shape.points.map(([x, y]) => ({ x, y })), false) : ""), [kind, shape.points]);
  const lines = useMemo(() => {
    if (!shape.text) return [];
    if (kind === "text") return shape.text.split("\n");
    return wrapText(shape.text, Math.max(10, w - textPad(shape) * 2), style.fontSize);
  }, [shape.text, kind, w, h, style.fontSize]);

  const lh = style.fontSize * LINE_HEIGHT;
  const textX = kind === "text" ? 6 : w / 2;
  const top = kind === "text" ? 4 + lh / 2 : kind === "sticky" && lines.length * lh > h - 32 ? 16 + lh / 2 : h / 2 - ((lines.length - 1) * lh) / 2;
  const label = `${KIND_LABEL[kind]}${shape.text ? `: ${shape.text}` : ""}${shape.locked ? ", locked" : ""}`;
  const sx = shape.pw ? w / shape.pw : 1;
  const sy = shape.ph ? h / shape.ph : 1;

  return (
    <g
      data-wb="shape"
      data-id={shape.id}
      transform={`translate(${f(shape.x)} ${f(shape.y)})${shape.rotation ? ` rotate(${f(shape.rotation / DEG)} ${f(w / 2)} ${f(h / 2)})` : ""}`}
      tabIndex={0}
      role="button"
      aria-label={label}
      aria-pressed={selected}
      className="outline-none"
    >
      <motion.g
        initial={fresh ? { scale: 0.7, opacity: 0 } : false}
        animate={{ scale: 1, opacity: fading ? 0.18 : 1 }}
        transition={{ type: "spring", stiffness: 560, damping: 26, opacity: { duration: 0.15 } }}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
      >
        <g opacity={style.opacity}>
          {kind === "draw" ? (
            <g transform={`scale(${f(sx)} ${f(sy)})`}>
              <path d={inkSpine} fill="none" stroke="transparent" strokeWidth={14} vectorEffect="non-scaling-stroke" pointerEvents="stroke" />
              <path d={ink} style={{ fill: stroke === "none" ? "var(--foreground)" : stroke }} />
            </g>
          ) : (
            <>
              <path d={paths.body} fill="none" stroke="transparent" strokeWidth={10} pointerEvents="all" />
              {kind === "sticky" && <path d={paths.body} transform="translate(0 3)" style={{ fill: "color-mix(in oklch, var(--foreground) 9%, transparent)" }} pointerEvents="none" />}
              {kind !== "text" &&
                (sketch ? (
                  <>
                    {fill !== "none" && <path d={sketch.fill} style={{ fill }} />}
                    {stroke !== "none" && <path d={sketch.stroke} fill="none" style={{ stroke }} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} />}
                  </>
                ) : (
                  <path d={paths.body} style={{ fill, stroke }} strokeWidth={stroke === "none" ? 0 : sw} strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round" />
                ))}
              {paths.detail && stroke !== "none" && <path d={paths.detail} fill="none" style={{ stroke }} strokeWidth={sw} strokeDasharray={dash} />}
            </>
          )}
          {lines.length > 0 && !hideText && (
            <text textAnchor={kind === "text" ? "start" : "middle"} dominantBaseline="central" pointerEvents="none" style={{ fill: kind === "text" ? stroke : "var(--foreground)", fontSize: style.fontSize, fontWeight: 500 }}>
              {lines.map((l, i) => (
                <tspan key={i} x={f(textX)} y={f(top + i * lh)}>
                  {l || " "}
                </tspan>
              ))}
            </text>
          )}
        </g>
      </motion.g>
    </g>
  );
});

type ConnectorViewProps = { c: Connector; geo: ConnectorGeometry; sketchy: boolean; fresh: boolean; hideLabel: boolean; fading: boolean; selected: boolean; describe: string };

const ConnectorView = memo(function ConnectorView({ c, geo, sketchy, fresh, hideLabel, fading, selected, describe }: ConnectorViewProps) {
  const sw = c.style.strokeWidth;
  const stroke = colorVar(c.style.stroke === "none" ? "foreground" : c.style.stroke);
  const sk = sketchy || c.style.sketchy;
  const d = useMemo(() => (sk ? sketchPath(geo.points, false, hashSeed(c.id), 1 + sw * 0.15, 1) : geo.d), [sk, geo, c.id, sw]);
  const fs = Math.round(c.style.fontSize * 0.8);
  const lw = c.label ? Math.max(...c.label.split("\n").map((l) => textWidth(l, fs))) + 16 : 0;
  const lines = c.label ? c.label.split("\n") : [];
  const lh = fs * LINE_HEIGHT;
  return (
    <g data-wb="conn" data-id={c.id} tabIndex={0} role="button" aria-label={describe} aria-pressed={selected} className="outline-none">
      <motion.g initial={fresh ? { opacity: 0 } : false} animate={{ opacity: fading ? 0.18 : c.style.opacity }} transition={{ duration: 0.18 }}>
        <path d={geo.d} fill="none" stroke="transparent" strokeWidth={Math.max(14, sw + 10)} pointerEvents="stroke" />
        <path d={d} fill="none" style={{ stroke }} strokeWidth={sw} strokeDasharray={dashFor(c.style.dash, sw)} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />
        {c.tail !== "none" && <path d={headPath(geo.start, geo.startDir, c.tail, sw)} style={{ fill: stroke, stroke }} strokeWidth={sw} strokeLinejoin="round" pointerEvents="none" />}
        {c.head !== "none" && <path d={headPath(geo.end, geo.endDir, c.head, sw)} style={{ fill: stroke, stroke }} strokeWidth={sw} strokeLinejoin="round" pointerEvents="none" />}
        {lines.length > 0 && !hideLabel && (
          <g transform={`translate(${f(geo.mid.x)} ${f(geo.mid.y)})`}>
            <rect x={-lw / 2} y={-(lines.length * lh) / 2 - 3} width={lw} height={lines.length * lh + 6} rx={6} style={{ fill: "var(--background)" }} />
            <text textAnchor="middle" dominantBaseline="central" style={{ fill: "var(--foreground)", fontSize: fs, fontWeight: 500 }}>
              {lines.map((l, i) => (
                <tspan key={i} x={0} y={f((i - (lines.length - 1) / 2) * lh)}>
                  {l || " "}
                </tspan>
              ))}
            </text>
          </g>
        )}
      </motion.g>
    </g>
  );
});

/* ------------------------------------------------------------------------------------ */
/* Minimap                                                                              */
/* ------------------------------------------------------------------------------------ */

function Minimap({ doc, camera, size, onCenter }: { doc: Doc; camera: Camera; size: { w: number; h: number }; onCenter: (p: Vec) => void }) {
  const W = 184;
  const H = 120;
  const view = { x: -camera.x / camera.z, y: -camera.y / camera.z, w: size.w / camera.z, h: size.h / camera.z };
  const content = useMemo(() => docBounds(doc), [doc]);
  const [frozen, setFrozen] = useState<Box | null>(null);
  const world = frozen ?? inflate(unionBoxes(content ? [content, view] : [view]) ?? view, 80);
  const k = Math.min(W / world.w, H / world.h);
  const ox = (W - world.w * k) / 2 - world.x * k;
  const oy = (H - world.h * k) / 2 - world.y * k;
  const at = (e: ReactPointerEvent<SVGSVGElement>): Vec => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left - ox) / k, y: (e.clientY - r.top - oy) / k };
  };
  return (
    <svg
      width={W}
      height={H}
      aria-hidden
      className="block cursor-pointer touch-none"
      style={{ direction: "ltr" }}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        setFrozen(world);
        onCenter(at(e));
      }}
      onPointerMove={(e) => {
        if (frozen && e.currentTarget.hasPointerCapture(e.pointerId)) onCenter(at(e));
      }}
      onPointerUp={() => setFrozen(null)}
      onPointerCancel={() => setFrozen(null)}
    >
      <g transform={`translate(${f(ox)} ${f(oy)}) scale(${k})`}>
        {doc.shapes.map((s) => {
          const b = shapeBounds(s);
          return <rect key={s.id} x={b.x} y={b.y} width={Math.max(b.w, 2 / k)} height={Math.max(b.h, 2 / k)} rx={4} style={{ fill: s.style.fill === "none" ? "color-mix(in oklch, var(--muted-foreground) 30%, transparent)" : fillVar(s.style.fill, 70) }} />;
        })}
        <rect x={view.x} y={view.y} width={view.w} height={view.h} rx={6 / k} strokeWidth={1.5 / k} style={{ fill: "color-mix(in oklch, var(--primary) 10%, transparent)", stroke: "var(--primary)" }} />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------------------------ */
/* Toolbar                                                                              */
/* ------------------------------------------------------------------------------------ */

function Toolbar({ tools, active, onPick, className }: { tools: ToolSpec[]; active: string; onPick: (key: string) => void; className?: string }) {
  const layoutId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const activeIndex = Math.max(0, tools.findIndex((t) => toolKey(t) === active));
  const [focusIndex, setFocusIndex] = useState(activeIndex);
  useEffect(() => setFocusIndex(activeIndex), [activeIndex]);
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    let i = focusIndex;
    if (e.key === "ArrowRight") i += rtl ? -1 : 1;
    else if (e.key === "ArrowLeft") i += rtl ? 1 : -1;
    else if (e.key === "Home") i = 0;
    else if (e.key === "End") i = tools.length - 1;
    else return;
    e.preventDefault();
    e.stopPropagation();
    i = (i + tools.length) % tools.length;
    setFocusIndex(i);
    refs.current[i]?.focus();
  };
  return (
    <div role="toolbar" aria-label="Drawing tools" aria-orientation="horizontal" onKeyDown={onKeyDown} className={cn("flex max-w-full items-center gap-0.5 overflow-x-auto p-1 [scrollbar-width:none]", floatingPanel, className)}>
      {tools.map((t, i) => {
        const k = toolKey(t);
        const on = k === active;
        const Icon = t.icon;
        return (
          <button
            key={k}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            tabIndex={i === focusIndex ? 0 : -1}
            aria-pressed={on}
            aria-label={t.label}
            aria-keyshortcuts={t.key?.toUpperCase()}
            title={t.key ? `${t.label} (${t.key.toUpperCase()})` : t.label}
            onClick={() => onPick(k)}
            onFocus={() => setFocusIndex(i)}
            className={cn(iconButton, on && "text-primary-foreground hover:bg-transparent active:bg-transparent")}
          >
            {on && <motion.span layoutId={layoutId} className="absolute inset-0 rounded-lg bg-primary" transition={{ type: "spring", stiffness: 520, damping: 36 }} />}
            <Icon className={cn("relative size-[18px]", t.id === "line" && "-rotate-45")} />
            {t.key && <span className="absolute bottom-0.5 end-1 text-[9px] font-medium uppercase leading-none opacity-55">{t.key}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------------------------ */
/* Style panel                                                                          */
/* ------------------------------------------------------------------------------------ */

const COLOR_LABEL: Record<ColorToken, string> = {
  none: "None",
  foreground: "Ink",
  muted: "Grey",
  primary: "Primary",
  "chart-1": "Blue",
  "chart-2": "Teal",
  "chart-3": "Amber",
  "chart-4": "Pink",
  "chart-5": "Coral",
  destructive: "Red",
  success: "Green",
};
const STROKE_SWATCHES: ColorToken[] = ["foreground", "muted", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5"];
const FILL_SWATCHES: ColorToken[] = ["none", "muted", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5"];

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-0.5">{children}</div>
    </div>
  );
}
const chip = (on: boolean) => cn("flex h-9 min-w-9 flex-1 items-center justify-center rounded-lg text-xs font-medium transition-colors", focusRing, on ? "bg-accent text-accent-foreground" : "hover:bg-muted");

function Swatch({ token, kind, on, onPick }: { token: ColorToken; kind: "fill" | "stroke"; on: boolean; onPick: () => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label={`${kind === "fill" ? "Fill" : "Stroke"} ${COLOR_LABEL[token]}`} title={COLOR_LABEL[token]} onClick={onPick} className={cn("flex size-9 items-center justify-center rounded-lg transition-colors hover:bg-muted", focusRing)}>
      <span
        className={cn("size-5 rounded-md border transition-transform", on && "scale-110 ring-2 ring-primary ring-offset-2 ring-offset-popover")}
        style={
          token === "none"
            ? { background: "linear-gradient(135deg, transparent 45%, var(--destructive) 45%, var(--destructive) 55%, transparent 55%)" }
            : { background: kind === "fill" ? fillVar(token, 55) : colorVar(token) }
        }
      />
    </button>
  );
}

type PanelProps = {
  style: ShapeStyle;
  showFill: boolean;
  showCorners: boolean;
  showText: boolean;
  conn: Pick<Connector, "route" | "head" | "tail"> | null;
  /** The whole board is drawn hand-drawn (prop), so the per-shape switch is moot. */
  sketchyForced: boolean;
  locked: boolean;
  canEdit: boolean;
  onStyle: (patch: Partial<ShapeStyle>, key: string) => void;
  onConn: (patch: Partial<Pick<Connector, "route" | "head" | "tail">>) => void;
  actions: { forward: () => void; backward: () => void; duplicate: () => void; remove: () => void; lock: () => void } | null;
};

function StylePanel({ style, showFill, showCorners, showText, conn, sketchyForced, locked, canEdit, onStyle, onConn, actions }: PanelProps) {
  const lineIcon = (w: number, dash?: string) => (
    <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden>
      <line x1="2" y1="5" x2="20" y2="5" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeDasharray={dash} />
    </svg>
  );
  const routeIcon = (d: string) => (
    <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
  const headIcon = (h: Head, start: boolean) => (
    <svg width="22" height="12" viewBox="0 0 22 12" aria-hidden className={cn(start && "-scale-x-100")}>
      <line x1="2" y1="6" x2={h === "none" ? 20 : 15} y2="6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      {h === "arrow" && <path d="M20 6 L14 2.5 L14 9.5 Z" fill="currentColor" />}
      {h === "dot" && <circle cx="17" cy="6" r="3" fill="currentColor" />}
    </svg>
  );
  return (
    <div className={cn("flex w-[17.25rem] flex-col gap-3 p-3", !canEdit && "pointer-events-none opacity-50")} aria-disabled={!canEdit}>
      <Row label="Stroke">
        {STROKE_SWATCHES.map((t) => (
          <Swatch key={t} token={t} kind="stroke" on={style.stroke === t} onPick={() => onStyle({ stroke: t }, "stroke")} />
        ))}
      </Row>
      {showFill && (
        <Row label="Fill">
          {FILL_SWATCHES.map((t) => (
            <Swatch key={t} token={t} kind="fill" on={style.fill === t} onPick={() => onStyle({ fill: t }, "fill")} />
          ))}
        </Row>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Row label="Width">
          {[1.5, 2.5, 4].map((w) => (
            <button key={w} type="button" aria-pressed={style.strokeWidth === w} aria-label={`Stroke width ${w}`} onClick={() => onStyle({ strokeWidth: w }, "sw")} className={chip(style.strokeWidth === w)}>
              {lineIcon(w)}
            </button>
          ))}
        </Row>
        <Row label="Line">
          {(["solid", "dashed", "dotted"] as const).map((d) => (
            <button key={d} type="button" aria-pressed={style.dash === d} aria-label={`${d} line`} onClick={() => onStyle({ dash: d }, "dash")} className={chip(style.dash === d)}>
              {lineIcon(2, d === "dashed" ? "5 3" : d === "dotted" ? "0.1 4" : undefined)}
            </button>
          ))}
        </Row>
      </div>
      {conn && (
        <>
          <Row label="Route">
            {(
              [
                ["straight", "M3 13 L17 3"],
                ["curved", "M3 13 C 10 13, 10 3, 17 3"],
                ["elbow", "M3 13 H10 V3 H17"],
              ] as const
            ).map(([r, d]) => (
              <button key={r} type="button" aria-pressed={conn.route === r} aria-label={`${r} route`} title={r} onClick={() => onConn({ route: r })} className={chip(conn.route === r)}>
                {routeIcon(d)}
              </button>
            ))}
          </Row>
          <div className="grid grid-cols-2 gap-3">
            <Row label="Start">
              {(["none", "arrow", "dot"] as const).map((h) => (
                <button key={h} type="button" aria-pressed={conn.tail === h} aria-label={`Start ${h}`} onClick={() => onConn({ tail: h })} className={chip(conn.tail === h)}>
                  {headIcon(h, true)}
                </button>
              ))}
            </Row>
            <Row label="End">
              {(["none", "arrow", "dot"] as const).map((h) => (
                <button key={h} type="button" aria-pressed={conn.head === h} aria-label={`End ${h}`} onClick={() => onConn({ head: h })} className={chip(conn.head === h)}>
                  {headIcon(h, false)}
                </button>
              ))}
            </Row>
          </div>
        </>
      )}
      <div className="grid grid-cols-2 gap-3">
        {showCorners && (
          <Row label="Corners">
            {[false, true].map((r) => (
              <button key={String(r)} type="button" aria-pressed={style.round === r} aria-label={r ? "Round corners" : "Sharp corners"} onClick={() => onStyle({ round: r }, "round")} className={chip(style.round === r)}>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d={r ? "M3 14 V8 Q3 3 8 3 H14" : "M3 14 V3 H14"} />
                </svg>
              </button>
            ))}
          </Row>
        )}
        {showText && (
          <Row label="Text">
            {(
              [
                [14, "S"],
                [18, "M"],
                [24, "L"],
                [32, "XL"],
              ] as const
            ).map(([s, l]) => (
              <button key={s} type="button" aria-pressed={style.fontSize === s} aria-label={`Font size ${l}`} onClick={() => onStyle({ fontSize: s }, "font")} className={chip(style.fontSize === s)}>
                {l}
              </button>
            ))}
          </Row>
        )}
      </div>
      <label className="flex flex-col gap-1">
        <span className="flex justify-between text-[11px] font-medium text-muted-foreground">
          Opacity <span dir="ltr" className="tabular-nums">{Math.round(style.opacity * 100)}%</span>
        </span>
        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={Math.round(style.opacity * 100)}
          onChange={(e) => onStyle({ opacity: Number(e.target.value) / 100 }, "opacity")}
          className={cn("h-6 w-full accent-[var(--primary)]", focusRing)}
        />
      </label>
      <button
        type="button"
        role="switch"
        aria-checked={style.sketchy || sketchyForced}
        disabled={sketchyForced}
        title={sketchyForced ? "The whole board is hand-drawn" : undefined}
        onClick={() => onStyle({ sketchy: !style.sketchy }, "sketchy")}
        className={cn("flex h-10 items-center justify-between rounded-lg px-1 text-sm disabled:opacity-60", focusRing)}
      >
        <span>Hand-drawn</span>
        <span className={cn("relative h-6 w-10 rounded-full transition-colors", style.sketchy || sketchyForced ? "bg-primary" : "bg-muted")}>
          <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 34 }} className={cn("absolute top-1 size-4 rounded-full bg-card shadow-card", style.sketchy || sketchyForced ? "end-1" : "start-1")} />
        </span>
      </button>
      {actions && (
        <div role="group" aria-label="Arrange" className="-mx-1 flex justify-between border-t pt-2">
          <button type="button" className={iconButton} aria-label="Send backward" title="Send backward (Ctrl [)" onClick={actions.backward}>
            <ArrowDown className="size-4" />
          </button>
          <button type="button" className={iconButton} aria-label="Bring forward" title="Bring forward (Ctrl ])" onClick={actions.forward}>
            <ArrowUp className="size-4" />
          </button>
          <button type="button" className={iconButton} aria-label="Duplicate" title="Duplicate (Ctrl D)" onClick={actions.duplicate}>
            <Copy className="size-4" />
          </button>
          <button type="button" className={iconButton} aria-label={locked ? "Unlock" : "Lock"} title={`${locked ? "Unlock" : "Lock"} (Ctrl Shift L)`} onClick={actions.lock}>
            {locked ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
          </button>
          <button type="button" className={cn(iconButton, "text-destructive")} aria-label="Delete" title="Delete (Del)" onClick={actions.remove}>
            <Trash className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------------------ */
/* Menus                                                                                */
/* ------------------------------------------------------------------------------------ */

export type MenuItem = { label: string; shortcut?: string; icon?: ComponentType<{ className?: string }>; onSelect: () => void; disabled?: boolean; danger?: boolean; checked?: boolean } | "separator";

/** A keyboard-navigable menu (arrow keys, Home/End, Escape) that closes on outside press. */
export function PopMenu({ items, onClose, style, className, label }: { items: MenuItem[]; onClose: () => void; style?: CSSProperties; className?: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const first = ref.current?.querySelector<HTMLElement>("[role^=menuitem]:not([aria-disabled=true])");
    first?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [onClose]);
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const els = [...(ref.current?.querySelectorAll<HTMLElement>("[role^=menuitem]:not([aria-disabled=true])") ?? [])];
    const i = els.indexOf(document.activeElement as HTMLElement);
    let n = -1;
    if (e.key === "ArrowDown") n = (i + 1) % els.length;
    else if (e.key === "ArrowUp") n = (i - 1 + els.length) % els.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = els.length - 1;
    else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (n >= 0) {
      e.preventDefault();
      els[n]?.focus();
    }
    e.stopPropagation();
  };
  return (
    <motion.div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      initial={{ opacity: 0, scale: 0.96, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
      transition={{ type: "spring", stiffness: 600, damping: 36 }}
      style={style}
      className={cn("absolute z-30 max-h-[calc(100%-1rem)] min-w-52 overflow-y-auto p-1 text-sm", floatingPanel, className)}
    >
      {items.map((it, i) =>
        it === "separator" ? (
          <div key={i} role="separator" className="my-1 h-px bg-border" />
        ) : (
          <button
            key={i}
            type="button"
            role={it.checked === undefined ? "menuitem" : "menuitemcheckbox"}
            aria-checked={it.checked}
            aria-disabled={it.disabled || undefined}
            tabIndex={-1}
            onClick={() => {
              if (it.disabled) return;
              onClose();
              it.onSelect();
            }}
            className={cn(
              "flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-start outline-none focus-visible:bg-muted hover:bg-muted",
              it.disabled && "pointer-events-none opacity-40",
              it.danger && "text-destructive",
            )}
          >
            {it.icon ? <it.icon className="size-4 shrink-0 opacity-80" /> : <span className="size-4 shrink-0" />}
            <span className="flex-1">{it.label}</span>
            {it.checked !== undefined && <span className={cn("size-2 rounded-full", it.checked ? "bg-primary" : "bg-muted")} />}
            {it.shortcut && (
              <kbd dir="ltr" className="font-sans text-[11px] text-muted-foreground">
                {it.shortcut}
              </kbd>
            )}
          </button>
        ),
      )}
    </motion.div>
  );
}

/* ------------------------------------------------------------------------------------ */
/* Inline text editor                                                                   */
/* ------------------------------------------------------------------------------------ */

export type EditorProps = {
  initial: string;
  /** Screen rect (container px) and rotation of the box being edited. */
  rect: Box;
  rotation: number;
  fontSize: number;
  align: "center" | "start";
  multiline: boolean;
  color: string;
  onInput?: (text: string) => void;
  onCommit: (text: string) => void;
  /** Select the initial text (default) or put the caret at its end. */
  selectAll?: boolean;
  /** Extra classes for the textarea (weight, colour). */
  inputClassName?: string;
};

/** A textarea laid over a box on the canvas while its text is edited; Escape or click-away commits. */
export function TextEditor({ initial, rect, rotation, fontSize, align, multiline, color, onInput, onCommit, selectAll = true, inputClassName }: EditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(initial);
  const done = useRef(false);
  const commit = () => {
    if (done.current) return;
    done.current = true;
    onCommit(text);
  };
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (selectAll) el.select();
    else el.setSelectionRange(el.value.length, el.value.length);
  }, [selectAll]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [text, fontSize, rect.w]);
  return (
    <div
      className={cn("pointer-events-none absolute z-20 flex", align === "center" ? "items-center justify-center" : "items-start justify-start")}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, transform: rotation ? `rotate(${rotation}rad)` : undefined }}
    >
      <textarea
        ref={ref}
        value={text}
        rows={1}
        dir="auto"
        aria-label="Edit text"
        spellCheck={false}
        onChange={(e) => {
          setText(e.target.value);
          onInput?.(e.target.value);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey || !multiline))) {
            e.preventDefault();
            commit();
          }
        }}
        onPointerDown={(e) => e.stopPropagation()}
        className={cn("pointer-events-auto block w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-muted-foreground/60", align === "center" ? "text-center" : "text-start", inputClassName)}
        placeholder="Type…"
        style={{ fontSize, lineHeight: LINE_HEIGHT, fontWeight: 500, color, padding: align === "start" ? `${4 * (fontSize / 18)}px ${6 * (fontSize / 18)}px` : "0 4px", caretColor: "var(--primary)" }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------------------------ */
/* Whiteboard                                                                           */
/* ------------------------------------------------------------------------------------ */

export type ConnectToEmptyArgs = { doc: Doc; from: Shape; side: Side; /** Where the wire was dropped; null for a click on the handle. */ point: Vec | null };
export type ConnectToEmptyResult = { doc: Doc; select?: string[]; edit?: string } | null;

export type WhiteboardApi = {
  serialize: () => Doc;
  /** Load untrusted JSON (or a Doc). Returns false if it is not a board. */
  load: (doc: unknown, opts?: { fit?: boolean; resetHistory?: boolean }) => boolean;
  getDoc: () => Doc;
  /** Change the document as one undo step; `animate` tweens shapes to their new boxes. */
  update: (fn: (doc: Doc) => Doc, opts?: { animate?: boolean; fit?: boolean; announce?: string }) => void;
  zoomToFit: (animate?: boolean) => void;
  select: (ids: string[]) => void;
  edit: (id: string) => void;
  announce: (message: string) => void;
};

export type WhiteboardProps = {
  value?: Doc;
  defaultValue?: Doc;
  onChange?: (doc: Doc) => void;
  /** The tools in the toolbar, in order. */
  tools?: ToolSpec[];
  /** Draw every shape with the hand-drawn look. */
  sketchy?: boolean;
  /** Snap moves and new shapes to a 20px grid (alignment guides still win). */
  gridSnap?: boolean;
  showGrid?: boolean;
  showMinimap?: boolean;
  /** Route for new connectors. */
  defaultRoute?: Route;
  /** Connection handles on a hovered shape: small dots, or + buttons (click one to add a connected shape when onConnectToEmpty is set). */
  connectHandles?: "dots" | "plus";
  /** Dropping a new connector on empty canvas (or clicking a + handle) can create a shape there. */
  onConnectToEmpty?: (args: ConnectToEmptyArgs) => ConnectToEmptyResult;
  /** Extra buttons after undo/redo. */
  toolbarExtra?: (api: WhiteboardApi) => ReactNode;
  hints?: string[] | false;
  label?: string;
  fitOnMount?: boolean;
  /** File name stem for exports. */
  fileName?: string;
  className?: string;
  ref?: Ref<WhiteboardApi>;
};

type MoveSample = { x: number; y: number; shift: boolean; alt: boolean };
type Gesture =
  | { t: "none" }
  | { t: "marquee"; start: Vec; base: string[] }
  | { t: "move"; start: Vec; orig: Map<string, Shape>; conns: Map<string, Connector>; bounds: Box; others: Box[]; moved: boolean; clickId: string | null }
  | { t: "resize"; hx: number; hy: number; orig: Shape[]; bounds: Box }
  | { t: "rotate"; center: Vec; a0: number; orig: Shape[] }
  | { t: "create"; start: Vec; id: string; spec: ToolSpec }
  | { t: "draw"; id: string; pts: number[][]; last: { x: number; y: number; t: number }; pressure: number }
  | { t: "connect"; id: string; which: "from" | "to"; isNew: boolean; viaHandle: boolean; fromShape?: string; fromSide?: Side; downAt: Vec; travel: number; drop: Vec }
  | { t: "erase"; last: Vec; hits: Set<string> };
type Hit = { kind: string; id: string; data: DOMStringMap } | null;

const GRID = 20;
const MIN_SIZE = 8;
const DEFAULT_HINTS = ["Space + drag to pan", "Ctrl/⌘ + scroll to zoom", "Double-click to edit text", "Drag a side dot to connect"];
const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
const HANDLE_CURSOR: Record<string, string> = { nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize", n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize" };

function readHit(t: EventTarget | null): Hit {
  const el = t instanceof Element ? t.closest<SVGElement | HTMLElement>("[data-wb]") : null;
  if (!el) return null;
  return { kind: el.dataset.wb ?? "", id: el.dataset.id ?? "", data: el.dataset };
}
const uniq = (ids: string[]) => [...new Set(ids)];
function reorderItems<T extends { id: string }>(arr: T[], ids: Set<string>, dir: "forward" | "backward" | "front" | "back"): T[] {
  if (dir === "front") return [...arr.filter((x) => !ids.has(x.id)), ...arr.filter((x) => ids.has(x.id))];
  if (dir === "back") return [...arr.filter((x) => ids.has(x.id)), ...arr.filter((x) => !ids.has(x.id))];
  const out = [...arr];
  if (dir === "forward") {
    for (let i = out.length - 2; i >= 0; i--) if (ids.has(out[i].id) && !ids.has(out[i + 1].id)) [out[i], out[i + 1]] = [out[i + 1], out[i]];
  } else {
    for (let i = 1; i < out.length; i++) if (ids.has(out[i].id) && !ids.has(out[i - 1].id)) [out[i], out[i - 1]] = [out[i - 1], out[i]];
  }
  return out;
}
const shapeName = (s: Shape | undefined) => (s ? (s.text.trim() ? `“${s.text.trim().split("\n")[0]}”` : KIND_LABEL[s.kind].toLowerCase()) : "");

export function Whiteboard({
  value,
  defaultValue,
  onChange,
  tools = WHITEBOARD_TOOLS,
  sketchy = false,
  gridSnap = false,
  showGrid = true,
  showMinimap = true,
  defaultRoute = "elbow",
  connectHandles = "dots",
  onConnectToEmpty,
  toolbarExtra,
  hints,
  label = "Whiteboard",
  fitOnMount = true,
  fileName = "whiteboard",
  className,
  ref,
}: WhiteboardProps) {
  const reduced = useReducedMotion();
  const [doc, hist] = useHistory<Doc>(() => value ?? defaultValue ?? emptyDoc());
  const gesture = useRef<Gesture>({ t: "none" });
  const cancelRef = useRef<() => void>(() => {});
  const pz = usePanZoom({ minZoom: 0.1, maxZoom: 6, onGestureStart: () => cancelRef.current() });
  const cam = pz.camera;
  const z = cam.z;

  const [tool, setToolState] = useState<string>(() => toolKey(tools[0] ?? WHITEBOARD_TOOLS[0]));
  const [selection, setSelection] = useState<string[]>([]);
  const [hover, setHover] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; type: "shape" | "conn"; initial: string } | null>(null);
  const [guides, setGuides] = useState<{ x1: number; y1: number; x2: number; y2: number }[]>([]);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [fading, setFading] = useState<Set<string>>(() => new Set());
  const [dropTarget, setDropTarget] = useState<{ id: string; side?: Side } | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [mainMenu, setMainMenu] = useState(false);
  const [minimap, setMinimap] = useState(showMinimap);
  const [snap, setSnap] = useState(gridSnap);
  const [route, setRoute] = useState<Route>(defaultRoute);
  const [panelOpen, setPanelOpen] = useState(false);
  const [current, setCurrent] = useState<ShapeStyle>(DEFAULT_STYLE);
  const [exportReq, setExportReq] = useState<"svg" | "png" | null>(null);
  const [liveNode, announce] = useAnnouncer();
  useEffect(() => setMinimap(showMinimap), [showMinimap]);
  useEffect(() => setSnap(gridSnap), [gridSnap]);
  useEffect(() => setRoute(defaultRoute), [defaultRoute]);

  const fresh = useRef(new Set<string>());
  const contentRef = useRef<SVGGElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastPointer = useRef<Vec | null>(null);
  const pointerActive = useRef(false);
  const longPress = useRef<{ timer: number; x: number; y: number } | null>(null);
  const moveFrame = useRef(0);
  const pendingMove = useRef<MoveSample | null>(null);
  const animFrame = useRef(0);
  const clipboard = useRef<{ shapes: Shape[]; connectors: Connector[] } | null>(null);
  const pasteCount = useRef(0);
  const selRef = useRef(selection);
  selRef.current = selection;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Controlled value: adopt outside changes as an undoable step; our own echoes are ignored.
  useEffect(() => {
    if (value && value !== hist.get()) hist.set(value, "record");
  }, [value, hist]);
  const emitted = useRef(doc);
  useEffect(() => {
    if (doc === emitted.current) return;
    emitted.current = doc;
    onChangeRef.current?.(doc);
  }, [doc]);

  const shapes = useMemo(() => shapeMap(doc), [doc]);
  const selSet = useMemo(() => new Set(selection), [selection]);
  // Drop selected ids that disappeared (undo, delete, load).
  useEffect(() => {
    setSelection((sel) => {
      const ok = sel.filter((id) => shapes.has(id) || doc.connectors.some((c) => c.id === id));
      return ok.length === sel.length ? sel : ok;
    });
  }, [doc, shapes]);

  // Connector geometry, cached per connector + the two shapes it is bound to.
  // Elbow routes also steer around other shapes, so they re-route whenever any shape changes.
  const obstacles = useMemo(() => doc.shapes.filter((s) => s.kind !== "text" && s.kind !== "draw").map((s) => ({ id: s.id, box: shapeBounds(s) })), [doc.shapes]);
  const geoCache = useRef(new Map<string, { c: Connector; a?: Shape; b?: Shape; o?: unknown; g: ConnectorGeometry }>());
  const geoOf = (c: Connector, map: Map<string, Shape> = shapes): ConnectorGeometry => {
    const a = c.from.shape ? map.get(c.from.shape) : undefined;
    const b = c.to.shape ? map.get(c.to.shape) : undefined;
    const o = c.route === "elbow" && map === shapes ? obstacles : undefined;
    const hit = geoCache.current.get(c.id);
    if (hit && hit.c === c && hit.a === a && hit.b === b && hit.o === o) return hit.g;
    const g = connectorGeometry(c, map, o);
    geoCache.current.set(c.id, { c, a, b, o, g });
    return g;
  };
  if (geoCache.current.size > doc.connectors.length * 2 + 50) geoCache.current.clear();

  const spec = tools.find((t) => toolKey(t) === tool) ?? tools[0] ?? WHITEBOARD_TOOLS[0];
  const compact = pz.size.w > 0 && pz.size.w < 640;
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || !pz.size.w) return;
    fitted.current = true;
    const b = docBounds(hist.get());
    if (fitOnMount && b) pz.fitTo(b, compact ? 40 : 88, false, 1);
    else pz.setCamera({ x: pz.size.w / 2, y: pz.size.h / 2, z: 1 });
  }, [pz, pz.size.w, pz.size.h, fitOnMount, compact, hist]);

  useEffect(
    () => () => {
      cancelAnimationFrame(moveFrame.current);
      cancelAnimationFrame(animFrame.current);
      if (longPress.current) window.clearTimeout(longPress.current.timer);
    },
    [],
  );

  /* ---------------------------------- helpers ---------------------------------- */

  const expandGroups = (ids: string[], d: Doc = hist.get()) => {
    const map = shapeMap(d);
    const groups = new Set(ids.map((id) => map.get(id)?.group).filter((g): g is string => !!g));
    if (!groups.size) return ids;
    return uniq([...ids, ...d.shapes.filter((s) => s.group && groups.has(s.group)).map((s) => s.id)]);
  };
  const commit = (next: Doc, message?: string, key?: string) => {
    hist.set(next, "record", key);
    if (message) announce(message);
  };
  const setTool = (k: string) => {
    setToolState(k);
    setHover(null);
    if (k !== "select") setSelection([]);
  };
  const topShapeAt = (p: Vec, tol: number, exclude?: string): Shape | undefined => {
    const d = hist.get();
    for (let i = d.shapes.length - 1; i >= 0; i--) {
      const s = d.shapes[i];
      if (s.id !== exclude && shapeContains(s, p, tol)) return s;
    }
    return undefined;
  };
  const nearSide = (s: Shape, p: Vec, thr: number): Side | undefined => SIDES.find((side) => dist(sidePoint(s, side), p) < thr);
  const hitIdsAt = (p: Vec): string[] => {
    const d = hist.get();
    const map = shapeMap(d);
    const zz = pz.cam.current.z;
    const out: string[] = [];
    const s = topShapeAt(p, 3 / zz);
    if (s) out.push(s.id);
    for (const c of d.connectors) if (distToPolyline(p, geoOf(c, map).points) < 7 / zz) out.push(c.id);
    return out;
  };
  const markFresh = (ids: string[]) => {
    for (const id of ids) fresh.current.add(id);
    window.setTimeout(() => ids.forEach((id) => fresh.current.delete(id)), 600);
  };
  const viewBox = (): Box => {
    const c = pz.cam.current;
    return { x: -c.x / c.z, y: -c.y / c.z, w: pz.size.w / c.z, h: pz.size.h / c.z };
  };
  const viewCenter = (): Vec => boxCenter(viewBox());

  /* ---------------------------------- actions ---------------------------------- */

  const removeSelection = () => {
    const d = hist.get();
    const ids = new Set(selRef.current);
    if (!ids.size) return;
    const next = deleteFromDoc(d, ids);
    const gone = d.shapes.length - next.shapes.length + d.connectors.length - next.connectors.length;
    if (!gone) return announce("Locked items can’t be deleted");
    commit(next, `Deleted ${gone} item${gone === 1 ? "" : "s"}`);
    setSelection(next.shapes.filter((s) => ids.has(s.id)).map((s) => s.id));
  };
  const duplicate = (offset: Vec = { x: 24, y: 24 }) => {
    const d = hist.get();
    const ids = new Set(selRef.current);
    if (!ids.size) return;
    const cl = cloneItems(d, ids, offset);
    const newIds = [...cl.shapes.map((s) => s.id), ...cl.connectors.map((c) => c.id)];
    markFresh(newIds);
    commit({ ...d, shapes: [...d.shapes, ...cl.shapes], connectors: [...d.connectors, ...cl.connectors] }, `Duplicated ${newIds.length} item${newIds.length === 1 ? "" : "s"}`);
    setSelection(newIds);
  };
  const reorder = (dir: "forward" | "backward" | "front" | "back") => {
    const d = hist.get();
    const ids = new Set(selRef.current);
    if (!ids.size) return;
    commit({ ...d, shapes: reorderItems(d.shapes, ids, dir), connectors: reorderItems(d.connectors, ids, dir) }, { forward: "Brought forward", backward: "Sent backward", front: "Brought to front", back: "Sent to back" }[dir]);
  };
  const group = () => {
    const d = hist.get();
    const ids = new Set(selRef.current);
    if (d.shapes.filter((s) => ids.has(s.id)).length < 2) return;
    const g = uid("g");
    commit({ ...d, shapes: d.shapes.map((s) => (ids.has(s.id) ? { ...s, group: g } : s)) }, "Grouped");
  };
  const ungroup = () => {
    const d = hist.get();
    const ids = new Set(selRef.current);
    if (!d.shapes.some((s) => ids.has(s.id) && s.group)) return;
    commit({ ...d, shapes: d.shapes.map((s) => (ids.has(s.id) && s.group ? { ...s, group: undefined } : s)) }, "Ungrouped");
  };
  const toggleLock = () => {
    const d = hist.get();
    const ids = new Set(selRef.current);
    const sel = d.shapes.filter((s) => ids.has(s.id));
    if (!sel.length) return;
    const lock = sel.some((s) => !s.locked);
    commit({ ...d, shapes: d.shapes.map((s) => (ids.has(s.id) ? { ...s, locked: lock || undefined } : s)) }, lock ? "Locked" : "Unlocked");
  };
  const selectAll = () => {
    const d = hist.get();
    setTool("select");
    setSelection([...d.shapes.map((s) => s.id), ...d.connectors.map((c) => c.id)]);
    announce(`Selected ${d.shapes.length + d.connectors.length} items`);
  };
  const nudge = (dx: number, dy: number) => {
    const d = hist.get();
    const ids = new Set(selRef.current);
    if (!ids.size) return;
    const moveEnd = (e: Endpoint) => (e.shape ? e : { ...e, x: e.x + dx, y: e.y + dy });
    commit(
      {
        ...d,
        shapes: d.shapes.map((s) => (ids.has(s.id) && !s.locked ? { ...s, x: s.x + dx, y: s.y + dy } : s)),
        connectors: d.connectors.map((c) => (ids.has(c.id) ? { ...c, from: moveEnd(c.from), to: moveEnd(c.to) } : c)),
      },
      undefined,
      "nudge",
    );
  };
  const restyleText = (s: Shape): Shape => (s.kind === "text" ? { ...s, ...measureTextBox(s.text, s.style.fontSize) } : s);
  const applyStyle = (patch: Partial<ShapeStyle>, key: string) => {
    setCurrent((c) => ({ ...c, ...patch }));
    const ids = new Set(selRef.current);
    if (!ids.size) return;
    const d = hist.get();
    commit(
      {
        ...d,
        shapes: d.shapes.map((s) => (ids.has(s.id) ? restyleText({ ...s, style: { ...s.style, ...patch } }) : s)),
        connectors: d.connectors.map((c) => (ids.has(c.id) ? { ...c, style: { ...c.style, ...patch } } : c)),
      },
      undefined,
      `style-${key}`,
    );
  };
  const applyConn = (patch: Partial<Pick<Connector, "route" | "head" | "tail">>) => {
    if (patch.route) setRoute(patch.route);
    const ids = new Set(selRef.current);
    const d = hist.get();
    if (!d.connectors.some((c) => ids.has(c.id))) return;
    commit({ ...d, connectors: d.connectors.map((c) => (ids.has(c.id) ? { ...c, ...patch } : c)) }, undefined, "conn-style");
  };
  const zoomToFit = (animate = true) => pz.fitTo(docBounds(hist.get()), compact ? 40 : 88, animate, 1);

  const startEdit = (id: string) => {
    const d = hist.get();
    const s = d.shapes.find((x) => x.id === id);
    if (s) {
      if (s.kind === "draw" || s.locked) return;
      setSelection([id]);
      hist.begin();
      setEditing({ id, type: "shape", initial: s.text });
      return;
    }
    const c = d.connectors.find((x) => x.id === id);
    if (c) {
      setSelection([id]);
      hist.begin();
      setEditing({ id, type: "conn", initial: c.label });
    }
  };
  const onEditInput = (text: string) => {
    if (!editing || editing.type !== "shape") return;
    const d = hist.get();
    hist.set({ ...d, shapes: d.shapes.map((s) => (s.id === editing.id && s.kind === "text" ? { ...s, text, ...measureTextBox(text, s.style.fontSize) } : s)) }, "silent");
  };
  const finishEdit = (text: string) => {
    const ed = editing;
    setEditing(null);
    if (!ed) return;
    const d = hist.get();
    if (ed.type === "conn") {
      hist.set({ ...d, connectors: d.connectors.map((c) => (c.id === ed.id ? { ...c, label: text.trim() } : c)) }, "silent");
    } else {
      const s = d.shapes.find((x) => x.id === ed.id);
      if (s && s.kind === "text" && !text.trim()) {
        setSelection([]);
        if (!ed.initial) {
          hist.cancel();
          pz.ref.current?.focus({ preventScroll: true });
          return;
        }
        hist.set(deleteFromDoc(d, new Set([s.id])), "silent");
      } else if (s) {
        let next: Shape = { ...s, text };
        if (s.kind === "text") next = { ...next, ...measureTextBox(text, s.style.fontSize) };
        else if (s.kind === "sticky") {
          const need = wrapText(text, s.w - 32, s.style.fontSize).length * s.style.fontSize * LINE_HEIGHT + 32;
          next.h = Math.max(s.h, Math.ceil(need));
        }
        hist.set({ ...d, shapes: d.shapes.map((x) => (x.id === s.id ? next : x)) }, "silent");
      }
    }
    hist.end();
    if (text !== ed.initial) announce("Text updated");
    pz.ref.current?.focus({ preventScroll: true });
  };

  const addTextAt = (p: Vec, size = current.fontSize) => {
    const d = hist.get();
    const box = measureTextBox("", size);
    const s = createShape("text", { x: p.x - 6, y: p.y - box.h / 2, ...box }, { style: { ...styleFor("text", current), fontSize: size } });
    markFresh([s.id]);
    // One transaction from creation to commit: an empty result leaves no trace in history.
    hist.begin();
    hist.set({ ...d, shapes: [...d.shapes, s] }, "silent");
    setToolState("select");
    setSelection([s.id]);
    setEditing({ id: s.id, type: "shape", initial: "" });
  };

  const copySelection = (): { shapes: Shape[]; connectors: Connector[] } | null => {
    const d = hist.get();
    const ids = new Set(selRef.current);
    if (!ids.size) return null;
    const shapesSel = d.shapes.filter((s) => ids.has(s.id));
    const shapeIds = new Set(shapesSel.map((s) => s.id));
    const map = shapeMap(d);
    const connectors = d.connectors
      .filter((c) => ids.has(c.id) || (c.from.shape && shapeIds.has(c.from.shape) && c.to.shape && shapeIds.has(c.to.shape)))
      .map((c) => {
        // Ends bound to shapes that are not being copied become free points.
        const g = connectorGeometry(c, map);
        return {
          ...c,
          from: c.from.shape && !shapeIds.has(c.from.shape) ? { x: g.start.x, y: g.start.y } : c.from,
          to: c.to.shape && !shapeIds.has(c.to.shape) ? { x: g.end.x, y: g.end.y } : c.to,
        };
      });
    const data = { shapes: shapesSel, connectors };
    clipboard.current = data;
    return data;
  };
  const pasteData = (data: { shapes: Shape[]; connectors: Connector[] }) => {
    const temp: Doc = { version: 1, ...data };
    const b = docBounds(temp);
    if (!b) return;
    pasteCount.current += 1;
    const lp = lastPointer.current;
    const target = lp && boxesOverlap(viewBox(), { x: lp.x, y: lp.y, w: 1, h: 1 }) ? lp : add(boxCenter(b), { x: 24 * pasteCount.current, y: 24 * pasteCount.current });
    const offset = sub(target, boxCenter(b));
    const ids = new Set([...temp.shapes.map((s) => s.id), ...temp.connectors.map((c) => c.id)]);
    const cl = cloneItems(temp, ids, offset);
    const d = hist.get();
    const newIds = [...cl.shapes.map((s) => s.id), ...cl.connectors.map((c) => c.id)];
    markFresh(newIds);
    commit({ ...d, shapes: [...d.shapes, ...cl.shapes], connectors: [...d.connectors, ...cl.connectors] }, `Pasted ${newIds.length} item${newIds.length === 1 ? "" : "s"}`);
    setToolState("select");
    setSelection(newIds);
  };
  const pasteText = (text: string) => {
    if (!text) {
      if (clipboard.current) pasteData(clipboard.current);
      return;
    }
    try {
      const parsed: unknown = JSON.parse(text);
      if (isObj(parsed) && parsed.motionWhiteboard === 1) {
        const d = parseDoc(parsed);
        if (d) return pasteData(d);
      }
    } catch {
      // Not ours: paste as text.
    }
    const d = hist.get();
    const clean = text.replace(/\r\n/g, "\n").slice(0, 4000);
    const box = measureTextBox(clean, current.fontSize);
    const p = lastPointer.current && boxesOverlap(viewBox(), { ...lastPointer.current, w: 1, h: 1 }) ? lastPointer.current : viewCenter();
    const s = createShape("text", { x: p.x - box.w / 2, y: p.y - box.h / 2, ...box }, { text: clean, style: styleFor("text", current) });
    markFresh([s.id]);
    commit({ ...d, shapes: [...d.shapes, s] }, "Pasted text");
    setSelection([s.id]);
  };

  const animateDoc = (target: Doc, onDone?: () => void) => {
    cancelAnimationFrame(animFrame.current);
    const from = hist.get();
    if (reduced || prefersReducedMotion()) {
      hist.set(target, "record");
      onDone?.();
      return;
    }
    hist.begin();
    const fromMap = shapeMap(from);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / 480);
      const e = 1 - Math.pow(1 - t, 3);
      if (t >= 1) {
        hist.set(target, "silent");
        hist.end();
        onDone?.();
        return;
      }
      const tween = target.shapes.map((s) => {
        const o = fromMap.get(s.id);
        return o ? { ...s, x: o.x + (s.x - o.x) * e, y: o.y + (s.y - o.y) * e, w: o.w + (s.w - o.w) * e, h: o.h + (s.h - o.h) * e } : s;
      });
      hist.set({ ...target, shapes: tween }, "silent");
      animFrame.current = requestAnimationFrame(step);
    };
    animFrame.current = requestAnimationFrame(step);
  };

  const api: WhiteboardApi = {
    serialize: () => JSON.parse(JSON.stringify(hist.get())) as Doc,
    load: (u, opts) => {
      const d = parseDoc(u);
      if (!d) return false;
      if (opts?.resetHistory) hist.reset(d);
      else hist.set(d, "record");
      setSelection([]);
      if (opts?.fit !== false) window.requestAnimationFrame(() => pz.fitTo(docBounds(d), compact ? 40 : 88, true, 1));
      return true;
    },
    getDoc: () => hist.get(),
    update: (fn, opts) => {
      const next = fn(hist.get());
      const fit = () => {
        if (opts?.fit) pz.fitTo(docBounds(next), compact ? 40 : 88, true, 1);
      };
      if (opts?.animate) {
        animateDoc(next);
        fit();
      } else {
        hist.set(next, "record");
        fit();
      }
      if (opts?.announce) announce(opts.announce);
    },
    zoomToFit,
    select: (ids) => setSelection(ids),
    edit: (id) => startEdit(id),
    announce,
  };
  const apiRef = useRef(api);
  apiRef.current = api;
  useImperativeHandle(
    ref,
    () => ({
      serialize: () => apiRef.current.serialize(),
      load: (u, o) => apiRef.current.load(u, o),
      getDoc: () => apiRef.current.getDoc(),
      update: (fn, o) => apiRef.current.update(fn, o),
      zoomToFit: (a) => apiRef.current.zoomToFit(a),
      select: (ids) => apiRef.current.select(ids),
      edit: (id) => apiRef.current.edit(id),
      announce: (m) => apiRef.current.announce(m),
    }),
    [],
  );

  /* --------------------------------- gestures ---------------------------------- */

  const closeMenus = () => {
    setMenu(null);
    setMainMenu(false);
    if (!pz.ref.current?.contains(document.activeElement) || document.activeElement?.closest("[role=menu]")) pz.ref.current?.focus({ preventScroll: true });
  };
  const cancelGesture = () => {
    const g = gesture.current;
    if (longPress.current) {
      window.clearTimeout(longPress.current.timer);
      longPress.current = null;
    }
    if (g.t === "none") return;
    gesture.current = { t: "none" };
    cancelAnimationFrame(moveFrame.current);
    moveFrame.current = 0;
    hist.cancel();
    setMarquee(null);
    setGuides([]);
    setFading(new Set());
    setDropTarget(null);
  };
  cancelRef.current = cancelGesture;

  const openMenuAt = (clientX: number, clientY: number, hitId?: string) => {
    const r = pz.ref.current?.getBoundingClientRect();
    if (!r) return;
    if (hitId && !selRef.current.includes(hitId)) {
      setToolState("select");
      setSelection(expandGroups([hitId]));
    }
    setMenu({ x: clientX - r.left, y: clientY - r.top });
  };

  const beginMove = (p: Vec, ids: string[], alt: boolean, clickId: string | null) => {
    let d = hist.get();
    hist.begin();
    let moving = ids;
    if (alt) {
      const cl = cloneItems(d, new Set(ids), { x: 0, y: 0 });
      d = { ...d, shapes: [...d.shapes, ...cl.shapes], connectors: [...d.connectors, ...cl.connectors] };
      hist.set(d, "silent");
      moving = [...cl.shapes.map((s) => s.id), ...cl.connectors.map((c) => c.id)];
      setSelection(moving);
      announce("Duplicating");
    }
    const set = new Set(moving);
    const orig = new Map(d.shapes.filter((s) => set.has(s.id) && !s.locked).map((s) => [s.id, s] as const));
    const conns = new Map(d.connectors.filter((c) => set.has(c.id)).map((c) => [c.id, c] as const));
    const map = shapeMap(d);
    const boxes = [...orig.values()].map(shapeBounds);
    for (const c of conns.values()) if (!c.from.shape || !c.to.shape) boxes.push(boundsOfPoints(connectorGeometry(c, map).points));
    const view = inflate(viewBox(), 400 / pz.cam.current.z);
    const others = d.shapes.filter((s) => !set.has(s.id)).map(shapeBounds).filter((b) => boxesOverlap(b, view));
    gesture.current = { t: "move", start: p, orig, conns, bounds: unionBoxes(boxes) ?? { x: p.x, y: p.y, w: 0, h: 0 }, others, moved: false, clickId };
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    setMenu(null);
    setMainMenu(false);
    if (e.button === 2 || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (gesture.current.t !== "none") return;
    const wrap = pz.ref.current;
    if (wrap && !wrap.contains(document.activeElement)) wrap.focus({ preventScroll: true });
    if (editing) return;
    pointerActive.current = true;
    const p = pz.toWorld(e.clientX, e.clientY);
    lastPointer.current = p;
    let hit = readHit(e.target);
    const zz = pz.cam.current.z;
    if (hit?.kind === "halo") {
      // The invisible ring that keeps connection dots reachable: fall through to whatever is underneath.
      const under = topShapeAt(p, 2 / zz);
      hit = under ? { kind: "shape", id: under.id, data: {} } : null;
    }
    if (hit?.kind === "frame") {
      // Inside a multi-selection frame: the shape under the pointer still counts as clicked.
      const under = topShapeAt(p, 2 / zz);
      if (under && selRef.current.includes(under.id)) hit = { kind: "shape", id: under.id, data: {} };
    }
    if (e.pointerType === "touch") {
      const sx = e.clientX;
      const sy = e.clientY;
      const hitId = hit && (hit.kind === "shape" || hit.kind === "conn") ? hit.id : undefined;
      longPress.current = {
        x: sx,
        y: sy,
        timer: window.setTimeout(() => {
          longPress.current = null;
          cancelGesture();
          openMenuAt(sx, sy, hitId);
        }, 520),
      };
    }
    if (spec.id === "hand") {
      pz.startPan(e);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const d = hist.get();
    const newConnector = (from: Endpoint, viaHandle: boolean, kind: "line" | "arrow") => {
      const c = createConnector(from, { x: p.x, y: p.y }, { route: kind === "line" && !viaHandle ? "straight" : route, head: kind === "line" ? "none" : "arrow", style: { ...current, fill: "none", stroke: current.stroke === "none" ? "foreground" : current.stroke } });
      hist.begin();
      hist.set({ ...d, connectors: [...d.connectors, c] }, "silent");
      gesture.current = { t: "connect", id: c.id, which: "to", isNew: true, viaHandle, fromShape: from.shape, fromSide: from.side, downAt: { x: e.clientX, y: e.clientY }, travel: 0, drop: p };
    };

    if (hit?.kind === "port" && (spec.id === "select" || spec.id === "arrow" || spec.id === "line")) {
      const side = hit.data.side as Side;
      newConnector({ shape: hit.id, side, x: p.x, y: p.y }, true, spec.id === "line" ? "line" : "arrow");
      return;
    }

    switch (spec.id) {
      case "select": {
        if (hit?.kind === "handle") {
          const h = hit.data.h ?? "se";
          const orig = d.shapes.filter((s) => selRef.current.includes(s.id) && !s.locked);
          if (!orig.length) return;
          hist.begin();
          gesture.current = { t: "resize", hx: h.includes("e") ? 1 : h.includes("w") ? -1 : 0, hy: h.includes("s") ? 1 : h.includes("n") ? -1 : 0, orig, bounds: unionBoxes(orig.map(shapeBounds)) ?? orig[0] };
          return;
        }
        if (hit?.kind === "rotate") {
          const orig = d.shapes.filter((s) => selRef.current.includes(s.id) && !s.locked);
          if (!orig.length) return;
          const center = orig.length === 1 ? boxCenter(orig[0]) : boxCenter(unionBoxes(orig.map(shapeBounds)) ?? orig[0]);
          hist.begin();
          gesture.current = { t: "rotate", center, a0: Math.atan2(p.y - center.y, p.x - center.x), orig };
          return;
        }
        if (hit?.kind === "endpoint") {
          hist.begin();
          gesture.current = { t: "connect", id: hit.id, which: hit.data.which === "from" ? "from" : "to", isNew: false, viaHandle: false, downAt: { x: e.clientX, y: e.clientY }, travel: 0, drop: p };
          return;
        }
        if (hit?.kind === "shape" || hit?.kind === "conn" || hit?.kind === "frame") {
          const id = hit.kind === "frame" ? selRef.current[0] : hit.id;
          if (!id) return;
          const ids = hit.kind === "frame" ? selRef.current : hit.kind === "shape" ? expandGroups([id]) : [id];
          const cur = selRef.current;
          if (e.shiftKey && hit.kind !== "frame") {
            const allIn = ids.every((x) => cur.includes(x));
            const next = allIn ? cur.filter((x) => !ids.includes(x)) : uniq([...cur, ...ids]);
            setSelection(next);
            if (allIn) return;
            beginMove(p, next, e.altKey, null);
            return;
          }
          const keep = ids.every((x) => cur.includes(x));
          const next = keep ? cur : ids;
          if (!keep) setSelection(next);
          beginMove(p, next, e.altKey, keep && hit.kind !== "frame" ? id : null);
          return;
        }
        if (e.pointerType === "touch") {
          if (!e.shiftKey) setSelection([]);
          pz.startPan(e);
          return;
        }
        gesture.current = { t: "marquee", start: p, base: e.shiftKey ? selRef.current : [] };
        if (!e.shiftKey) setSelection([]);
        return;
      }
      case "shape": {
        const kind = spec.kind ?? "rect";
        const s = createShape(kind, { x: p.x, y: p.y, w: 1, h: 1 }, { style: { ...styleFor(kind, current), ...spec.style }, text: spec.text });
        hist.begin();
        hist.set({ ...d, shapes: [...d.shapes, s] }, "silent");
        gesture.current = { t: "create", start: p, id: s.id, spec };
        return;
      }
      case "text": {
        // Stop the mousedown that would move focus off the editor we are about to open.
        e.preventDefault();
        if (hit?.kind === "shape") startEdit(hit.id);
        else addTextAt(p);
        pointerActive.current = false;
        return;
      }
      case "sticky": {
        e.preventDefault();
        const size = spec.size ?? { w: 200, h: 200 };
        const s = createShape("sticky", { x: p.x - size.w / 2, y: p.y - size.h / 2, ...size }, { style: { ...styleFor("sticky", current), ...spec.style } });
        markFresh([s.id]);
        commit({ ...d, shapes: [...d.shapes, s] }, "Sticky note added");
        setToolState("select");
        setSelection([s.id]);
        hist.begin();
        setEditing({ id: s.id, type: "shape", initial: "" });
        pointerActive.current = false;
        return;
      }
      case "line":
      case "arrow": {
        const s = hit?.kind === "shape" ? shapes.get(hit.id) : topShapeAt(p, 2 / zz);
        newConnector(s ? { shape: s.id, x: p.x, y: p.y } : { x: p.x, y: p.y }, false, spec.id);
        return;
      }
      case "draw": {
        const s = createShape("draw", { x: p.x, y: p.y, w: 1, h: 1 }, { style: { ...current, fill: "none" } });
        s.points = [[0, 0, 0.5]];
        s.pw = 1;
        s.ph = 1;
        hist.begin();
        hist.set({ ...d, shapes: [...d.shapes, s] }, "silent");
        gesture.current = { t: "draw", id: s.id, pts: [[p.x, p.y, e.pointerType === "pen" ? e.pressure || 0.5 : 0.6]], last: { x: e.clientX, y: e.clientY, t: e.timeStamp }, pressure: 0.6 };
        return;
      }
      case "eraser": {
        const hits = new Set(hitIdsAt(p));
        gesture.current = { t: "erase", last: p, hits };
        setFading(new Set(hits));
        return;
      }
    }
  };

  const updateDraw = (g: Extract<Gesture, { t: "draw" }>) => {
    const d = hist.get();
    const s = d.shapes.find((x) => x.id === g.id);
    if (!s) return;
    const pad = s.style.strokeWidth * 1.6 + 2;
    const b = boundsOfPoints(g.pts.map(([x, y]) => ({ x, y })));
    const bx = b.x - pad;
    const by = b.y - pad;
    const w = b.w + pad * 2;
    const h = b.h + pad * 2;
    const next: Shape = { ...s, x: bx, y: by, w, h, pw: w, ph: h, points: g.pts.map(([x, y, pr]) => [f(x - bx), f(y - by), f(pr)]) };
    hist.set({ ...d, shapes: d.shapes.map((x) => (x.id === g.id ? next : x)) }, "silent");
  };

  const processMove = (m: MoveSample) => {
    const g = gesture.current;
    const p = pz.toWorld(m.x, m.y);
    const zz = pz.cam.current.z;
    const d = hist.get();
    switch (g.t) {
      case "marquee": {
        const b = boundsOfPoints([g.start, p]);
        setMarquee(b);
        const map = shapeMap(d);
        const inside = d.shapes.filter((s) => boxContains(b, shapeBounds(s))).map((s) => s.id);
        const conns = d.connectors.filter((c) => boxContains(b, boundsOfPoints(geoOf(c, map).points))).map((c) => c.id);
        setSelection(uniq([...g.base, ...expandGroups(inside, d), ...conns]));
        return;
      }
      case "move": {
        let dx = p.x - g.start.x;
        let dy = p.y - g.start.y;
        if (!g.moved && Math.hypot(dx, dy) * zz < 3) return;
        g.moved = true;
        if (m.shift) {
          if (Math.abs(dx) > Math.abs(dy)) dy = 0;
          else dx = 0;
        }
        const thr = 6 / zz;
        const nb = { x: g.bounds.x + dx, y: g.bounds.y + dy, w: g.bounds.w, h: g.bounds.h };
        let bx: { diff: number; at: number; o: Box } | null = null;
        let by: { diff: number; at: number; o: Box } | null = null;
        for (const o of g.others) {
          for (const a of [nb.x, nb.x + nb.w / 2, nb.x + nb.w])
            for (const b of [o.x, o.x + o.w / 2, o.x + o.w]) if (Math.abs(b - a) < thr && (!bx || Math.abs(b - a) < Math.abs(bx.diff))) bx = { diff: b - a, at: b, o };
          for (const a of [nb.y, nb.y + nb.h / 2, nb.y + nb.h])
            for (const b of [o.y, o.y + o.h / 2, o.y + o.h]) if (Math.abs(b - a) < thr && (!by || Math.abs(b - a) < Math.abs(by.diff))) by = { diff: b - a, at: b, o };
        }
        if (m.shift) {
          if (dx === 0) bx = null;
          if (dy === 0) by = null;
        }
        if (bx) dx += bx.diff;
        else if (snap && !(m.shift && dx === 0)) dx += Math.round(nb.x / GRID) * GRID - nb.x;
        if (by) dy += by.diff;
        else if (snap && !(m.shift && dy === 0)) dy += Math.round(nb.y / GRID) * GRID - nb.y;
        const fb = { x: g.bounds.x + dx, y: g.bounds.y + dy, w: g.bounds.w, h: g.bounds.h };
        const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
        if (bx) lines.push({ x1: bx.at, x2: bx.at, y1: Math.min(fb.y, bx.o.y) - 12, y2: Math.max(fb.y + fb.h, bx.o.y + bx.o.h) + 12 });
        if (by) lines.push({ y1: by.at, y2: by.at, x1: Math.min(fb.x, by.o.x) - 12, x2: Math.max(fb.x + fb.w, by.o.x + by.o.w) + 12 });
        setGuides(lines);
        const moveEnd = (e: Endpoint) => (e.shape ? e : { ...e, x: e.x + dx, y: e.y + dy });
        hist.set(
          {
            ...d,
            shapes: d.shapes.map((s) => {
              const o = g.orig.get(s.id);
              return o ? { ...s, x: o.x + dx, y: o.y + dy } : s;
            }),
            connectors: d.connectors.map((c) => {
              const o = g.conns.get(c.id);
              return o ? { ...c, from: moveEnd(o.from), to: moveEnd(o.to) } : c;
            }),
          },
          "silent",
        );
        return;
      }
      case "resize": {
        const next = new Map<string, Shape>();
        if (g.orig.length === 1) {
          const s0 = g.orig[0];
          const c0 = boxCenter(s0);
          const A = rotatePoint({ x: c0.x - (g.hx * s0.w) / 2, y: c0.y - (g.hy * s0.h) / 2 }, c0, s0.rotation);
          const l = sub(rotatePoint(p, A, -s0.rotation), A);
          let w = g.hx ? Math.max(MIN_SIZE, g.hx * l.x) : s0.w;
          let h = g.hy ? Math.max(MIN_SIZE, g.hy * l.y) : s0.h;
          if (m.shift || s0.kind === "text") {
            const ratio = s0.w / Math.max(1, s0.h);
            if (g.hx && g.hy) {
              if (w / ratio > h) h = w / ratio;
              else w = h * ratio;
            } else if (g.hx) h = w / ratio;
            else w = h * ratio;
          }
          if (snap && !s0.rotation) {
            if (g.hx) w = Math.max(GRID, Math.round(w / GRID) * GRID);
            if (g.hy) h = Math.max(GRID, Math.round(h / GRID) * GRID);
          }
          const C = add(A, rotatePoint({ x: g.hx ? (g.hx * w) / 2 : 0, y: g.hy ? (g.hy * h) / 2 : 0 }, { x: 0, y: 0 }, s0.rotation));
          let s: Shape = { ...s0, x: C.x - w / 2, y: C.y - h / 2, w, h };
          if (s0.kind === "text") s = { ...s, style: { ...s0.style, fontSize: clamp((s0.style.fontSize * h) / s0.h, 8, 96) } };
          next.set(s.id, s);
        } else {
          const B = g.bounds;
          const ax = g.hx > 0 ? B.x : g.hx < 0 ? B.x + B.w : B.x + B.w / 2;
          const ay = g.hy > 0 ? B.y : g.hy < 0 ? B.y + B.h : B.y + B.h / 2;
          let sx = g.hx ? Math.max(0.05, (g.hx * (p.x - ax)) / Math.max(1, B.w)) : 1;
          let sy = g.hy ? Math.max(0.05, (g.hy * (p.y - ay)) / Math.max(1, B.h)) : 1;
          if (m.shift) {
            const k = g.hx && g.hy ? Math.max(sx, sy) : g.hx ? sx : sy;
            sx = k;
            sy = k;
          }
          for (const o of g.orig) {
            const c = boxCenter(o);
            const nc = { x: ax + (c.x - ax) * sx, y: ay + (c.y - ay) * sy };
            const w = Math.max(MIN_SIZE / 2, o.w * sx);
            const h = Math.max(MIN_SIZE / 2, o.h * sy);
            let s: Shape = { ...o, x: nc.x - w / 2, y: nc.y - h / 2, w, h };
            if (o.kind === "text") s = { ...s, style: { ...o.style, fontSize: clamp(o.style.fontSize * sy, 8, 96) } };
            next.set(s.id, s);
          }
        }
        hist.set({ ...d, shapes: d.shapes.map((s) => next.get(s.id) ?? s) }, "silent");
        return;
      }
      case "rotate": {
        let a = Math.atan2(p.y - g.center.y, p.x - g.center.x) - g.a0;
        if (m.shift) {
          const base = g.orig.length === 1 ? g.orig[0].rotation : 0;
          a = Math.round((base + a) / (15 * DEG)) * 15 * DEG - base;
        }
        const next = new Map(
          g.orig.map((o) => {
            const nc = rotatePoint(boxCenter(o), g.center, a);
            let r = (o.rotation + a) % (Math.PI * 2);
            if (Math.abs(r) < 0.0001) r = 0;
            return [o.id, { ...o, x: nc.x - o.w / 2, y: nc.y - o.h / 2, rotation: r }] as const;
          }),
        );
        hist.set({ ...d, shapes: d.shapes.map((s) => next.get(s.id) ?? s) }, "silent");
        return;
      }
      case "create": {
        let w = p.x - g.start.x;
        let h = p.y - g.start.y;
        if (m.shift) {
          const k = Math.max(Math.abs(w), Math.abs(h));
          w = Math.sign(w || 1) * k;
          h = Math.sign(h || 1) * k;
        }
        let box: Box = m.alt
          ? { x: g.start.x - Math.abs(w), y: g.start.y - Math.abs(h), w: Math.abs(w) * 2, h: Math.abs(h) * 2 }
          : { x: Math.min(g.start.x, g.start.x + w), y: Math.min(g.start.y, g.start.y + h), w: Math.abs(w), h: Math.abs(h) };
        if (snap) {
          const x0 = Math.round(box.x / GRID) * GRID;
          const y0 = Math.round(box.y / GRID) * GRID;
          box = { x: x0, y: y0, w: Math.round((box.x + box.w - x0) / GRID) * GRID, h: Math.round((box.y + box.h - y0) / GRID) * GRID };
        }
        hist.set({ ...d, shapes: d.shapes.map((s) => (s.id === g.id ? { ...s, ...box, w: Math.max(1, box.w), h: Math.max(1, box.h) } : s)) }, "silent");
        return;
      }
      case "draw":
        updateDraw(g);
        return;
      case "connect": {
        g.travel = Math.max(g.travel, Math.hypot(m.x - g.downAt.x, m.y - g.downAt.y));
        g.drop = p;
        const c = d.connectors.find((x) => x.id === g.id);
        if (!c) return;
        const other = g.which === "to" ? c.from : c.to;
        const target = topShapeAt(p, 6 / zz, other.shape);
        let end: Endpoint;
        if (target) {
          const side = nearSide(target, p, 20 / zz);
          end = { shape: target.id, side, x: p.x, y: p.y };
          setDropTarget((t) => (t?.id === target.id && t.side === side ? t : { id: target.id, side }));
        } else {
          end = { x: p.x, y: p.y };
          setDropTarget(null);
        }
        hist.set({ ...d, connectors: d.connectors.map((x) => (x.id === g.id ? { ...x, [g.which]: end } : x)) }, "silent");
        return;
      }
      case "erase": {
        const steps = Math.max(1, Math.ceil((dist(g.last, p) * zz) / 6));
        for (let i = 1; i <= steps; i++) for (const id of hitIdsAt(add(g.last, mul(sub(p, g.last), i / steps)))) g.hits.add(id);
        g.last = p;
        setFading(new Set(g.hits));
        return;
      }
    }
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    lastPointer.current = pz.toWorld(e.clientX, e.clientY);
    const lp = longPress.current;
    if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 8) {
      window.clearTimeout(lp.timer);
      longPress.current = null;
    }
    const g = gesture.current;
    if (g.t === "none") {
      if (e.pointerType !== "touch" && (spec.id === "select" || spec.id === "arrow" || spec.id === "line") && !editing) {
        const hit = readHit(e.target);
        const id = hit && (hit.kind === "shape" || hit.kind === "port" || hit.kind === "halo") ? hit.id : null;
        const s = id ? shapes.get(id) : undefined;
        const next = s && s.kind !== "draw" && s.kind !== "text" ? s.id : null;
        setHover((h) => (h === next ? h : next));
      }
      return;
    }
    if (g.t === "draw") {
      const evs = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [];
      const list = evs.length ? evs : [e.nativeEvent];
      const zz = pz.cam.current.z;
      for (const ev of list) {
        const wp = pz.toWorld(ev.clientX, ev.clientY);
        const prev = g.pts[g.pts.length - 1];
        if (Math.hypot(wp.x - prev[0], wp.y - prev[1]) * zz < 1.5) continue;
        const dt = Math.max(1, ev.timeStamp - g.last.t);
        const speed = Math.hypot(ev.clientX - g.last.x, ev.clientY - g.last.y) / dt;
        const target = ev.pointerType === "pen" && ev.pressure > 0 ? ev.pressure : clamp(1.05 - speed * 0.42, 0.22, 1);
        g.pressure += (target - g.pressure) * 0.3;
        g.pts.push([wp.x, wp.y, g.pressure]);
        g.last = { x: ev.clientX, y: ev.clientY, t: ev.timeStamp };
      }
    }
    pendingMove.current = { x: e.clientX, y: e.clientY, shift: e.shiftKey, alt: e.altKey };
    if (!moveFrame.current)
      moveFrame.current = requestAnimationFrame(() => {
        moveFrame.current = 0;
        const m = pendingMove.current;
        pendingMove.current = null;
        if (m) processMove(m);
      });
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (longPress.current) {
      window.clearTimeout(longPress.current.timer);
      longPress.current = null;
    }
    pointerActive.current = false;
    if (moveFrame.current) {
      cancelAnimationFrame(moveFrame.current);
      moveFrame.current = 0;
      const m = pendingMove.current;
      pendingMove.current = null;
      if (m) processMove(m);
    }
    const g = gesture.current;
    gesture.current = { t: "none" };
    const d = hist.get();
    const zz = pz.cam.current.z;
    switch (g.t) {
      case "marquee":
        setMarquee(null);
        if (selRef.current.length) announce(`Selected ${selRef.current.length} item${selRef.current.length === 1 ? "" : "s"}`);
        return;
      case "move": {
        setGuides([]);
        hist.end();
        if (!g.moved && g.clickId && !e.shiftKey) setSelection(expandGroups([g.clickId]));
        if (g.moved) announce(`Moved ${g.orig.size + g.conns.size} item${g.orig.size + g.conns.size === 1 ? "" : "s"}`);
        return;
      }
      case "resize":
      case "rotate":
        hist.end();
        announce(g.t === "resize" ? "Resized" : "Rotated");
        return;
      case "create": {
        const s = d.shapes.find((x) => x.id === g.id);
        if (!s) return hist.end();
        let next = s;
        if (s.w * zz < 6 && s.h * zz < 6) {
          const size = g.spec.size ?? (s.kind === "ellipse" ? { w: 120, h: 120 } : s.kind === "diamond" ? { w: 140, h: 110 } : { w: 160, h: 100 });
          next = { ...s, x: g.start.x - size.w / 2, y: g.start.y - size.h / 2, ...size };
        } else next = { ...s, w: Math.max(MIN_SIZE, s.w), h: Math.max(MIN_SIZE, s.h) };
        hist.set({ ...d, shapes: d.shapes.map((x) => (x.id === g.id ? next : x)) }, "silent");
        hist.end();
        markFresh([s.id]);
        setToolState("select");
        setSelection([s.id]);
        announce(`${KIND_LABEL[s.kind]} added`);
        return;
      }
      case "draw":
        updateDraw(g);
        hist.end();
        announce("Drawing added");
        return;
      case "connect": {
        setDropTarget(null);
        const c = d.connectors.find((x) => x.id === g.id);
        if (!c) return hist.end();
        if (!g.isNew) {
          hist.end();
          return;
        }
        const end = c[g.which];
        const fromShape = g.fromShape ? d.shapes.find((s) => s.id === g.fromShape) : undefined;
        const without = { ...d, connectors: d.connectors.filter((x) => x.id !== c.id) };
        if (g.viaHandle && fromShape && g.fromSide && !end.shape && onConnectToEmpty) {
          const res = onConnectToEmpty({ doc: without, from: fromShape, side: g.fromSide, point: g.travel < 6 ? null : g.drop });
          if (res) {
            const before = new Set([...d.shapes.map((s) => s.id), ...d.connectors.map((x) => x.id)]);
            markFresh([...res.doc.shapes.map((s) => s.id), ...res.doc.connectors.map((x) => x.id)].filter((id) => !before.has(id)));
            hist.set(res.doc, "silent");
            hist.end();
            setToolState("select");
            if (res.select) setSelection(res.select);
            if (res.edit) {
              const id = res.edit;
              window.requestAnimationFrame(() => apiRef.current.edit(id));
            }
            announce("Connected shape added");
            return;
          }
        }
        if (g.travel < 6) {
          hist.cancel();
          return;
        }
        hist.end();
        markFresh([c.id]);
        setToolState("select");
        setSelection([c.id]);
        const a = c.from.shape ? shapeName(d.shapes.find((s) => s.id === c.from.shape)) : "";
        const b = c.to.shape ? shapeName(d.shapes.find((s) => s.id === c.to.shape)) : "";
        announce(a && b ? `Connected ${a} to ${b}` : "Arrow added");
        return;
      }
      case "erase": {
        setFading(new Set());
        if (!g.hits.size) return;
        const next = deleteFromDoc(d, g.hits);
        const gone = d.shapes.length - next.shapes.length + d.connectors.length - next.connectors.length;
        if (gone) commit(next, `Erased ${gone} item${gone === 1 ? "" : "s"}`);
        return;
      }
      default:
        return;
    }
  };

  /* --------------------------------- keyboard ---------------------------------- */

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (isTyping(e.target) || e.defaultPrevented) return;
    const mod = e.metaKey || e.ctrlKey;
    // Buttons, menus and the style panel keep Enter, Space and arrows for themselves.
    const fromControl = e.target instanceof HTMLElement && !!e.target.closest("button, [role=menu], [role=toolbar], [role=region], input");
    if (fromControl && (e.key === "Enter" || e.key === " " || e.key.startsWith("Arrow") || e.key === "Home" || e.key === "End")) return;
    const k = e.key.toLowerCase();
    const stop = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (e.key === "Escape") {
      if (gesture.current.t !== "none") cancelGesture();
      else if (menu || mainMenu) {
        setMenu(null);
        setMainMenu(false);
      } else if (selRef.current.length) {
        setSelection([]);
        announce("Selection cleared");
        pz.ref.current?.focus({ preventScroll: true });
      } else if (spec.id !== "select") setTool(toolKey(tools[0]));
      return stop();
    }
    if (mod && k === "z") {
      stop();
      const ok = e.shiftKey ? hist.redo() : hist.undo();
      announce(ok ? (e.shiftKey ? "Redone" : "Undone") : e.shiftKey ? "Nothing to redo" : "Nothing to undo");
      return;
    }
    if (mod && k === "y") {
      stop();
      announce(hist.redo() ? "Redone" : "Nothing to redo");
      return;
    }
    if (mod && k === "d") return stop(), duplicate();
    if (mod && k === "g") return stop(), e.shiftKey ? ungroup() : group();
    if (mod && k === "a") return stop(), selectAll();
    if (mod && e.shiftKey && k === "l") return stop(), toggleLock();
    if (mod && e.code === "BracketRight") return stop(), reorder(e.shiftKey ? "front" : "forward");
    if (mod && e.code === "BracketLeft") return stop(), reorder(e.shiftKey ? "back" : "backward");
    if (mod && (e.key === "=" || e.key === "+")) return stop(), pz.zoomStep(1);
    if (mod && e.key === "-") return stop(), pz.zoomStep(-1);
    if (mod && e.key === "0") return stop(), pz.zoomTo(1);
    if (e.shiftKey && e.code === "Digit1") return stop(), zoomToFit();
    if (mod) return;
    if (e.key === "Delete" || e.key === "Backspace") {
      if (selRef.current.length) {
        stop();
        removeSelection();
      }
      return;
    }
    if (e.key.startsWith("Arrow") && selRef.current.length) {
      stop();
      const step = e.shiftKey ? 10 : 1;
      nudge(e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0, e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0);
      return;
    }
    if (e.key === "Enter" && selRef.current.length === 1) {
      stop();
      startEdit(selRef.current[0]);
      return;
    }
    if (!e.altKey && k.length === 1) {
      const t = tools.find((x) => x.key === k);
      if (t) {
        stop();
        setTool(toolKey(t));
        announce(`${t.label} tool`);
      }
    }
  };

  /* --------------------------------- export ------------------------------------ */

  useEffect(() => {
    if (!exportReq) return;
    const g = contentRef.current;
    const b = docBounds(hist.get());
    const kind = exportReq;
    setExportReq(null);
    if (!g || !b) {
      announce("Nothing to export yet");
      return;
    }
    const bg = getComputedStyle(pz.ref.current ?? document.body).backgroundColor;
    const markup = exportSvgMarkup(g, b, bg);
    if (kind === "svg") {
      downloadBlob(new Blob([markup], { type: "image/svg+xml" }), `${fileName}.svg`);
      announce("Exported SVG");
    } else {
      const pb = inflate(b, 32);
      void svgToPng(markup, pb.w, pb.h, 2).then((blob) => {
        if (blob) {
          downloadBlob(blob, `${fileName}.png`);
          announce("Exported PNG");
        } else announce("PNG export failed");
      });
    }
  }, [exportReq, hist, pz.ref, fileName, announce]);

  /* --------------------------------- render ------------------------------------ */

  const view: Box = { x: -cam.x / z, y: -cam.y / z, w: pz.size.w / z, h: pz.size.h / z };
  const cull = !exportReq && doc.shapes.length > 150;
  const near = inflate(view, 240 / z);
  const visibleShapes = cull ? doc.shapes.filter((s) => selSet.has(s.id) || boxesOverlap(shapeBounds(s), near)) : doc.shapes;
  const geos = doc.connectors.map((c) => [c, geoOf(c)] as const);
  const visibleConns = cull ? geos.filter(([c, g]) => selSet.has(c.id) || boxesOverlap(boundsOfPoints(g.points), near)) : geos;
  const g0 = gesture.current;
  const busy = g0.t !== "none";
  const selShapes = doc.shapes.filter((s) => selSet.has(s.id));
  const selConns = doc.connectors.filter((c) => selSet.has(c.id));
  const single = selShapes.length === 1 && selConns.length === 0 ? selShapes[0] : null;
  const anyLocked = selShapes.some((s) => s.locked);
  const showSelection = (selShapes.length > 0 || selConns.length > 1) && !(editing && single) && g0.t !== "create" && g0.t !== "draw";
  const selBounds = unionBoxes([...selShapes.map(shapeBounds), ...selConns.map((c) => boundsOfPoints(geoOf(c).points))]);
  const hs = 9 / z;
  const portShape =
    !busy && !editing && (spec.id === "select" || spec.id === "arrow" || spec.id === "line")
      ? (hover ? shapes.get(hover) : undefined) ?? (single && single.kind !== "draw" && single.kind !== "text" && !single.locked && spec.id === "select" ? single : undefined)
      : undefined;
  const plus = connectHandles === "plus";
  const describeConn = (c: Connector) => {
    const kind = c.head === "none" && c.tail === "none" ? "Line" : "Arrow";
    const a = c.from.shape ? shapeName(shapes.get(c.from.shape)) : "";
    const b = c.to.shape ? shapeName(shapes.get(c.to.shape)) : "";
    return `${kind}${a ? ` from ${a}` : ""}${b ? ` to ${b}` : ""}${c.label ? `, labelled “${c.label}”` : ""}`;
  };

  const cursor = pz.panning ? "grabbing" : pz.spaceHeld || spec.id === "hand" ? "grab" : spec.id === "text" ? "text" : spec.id === "eraser" ? "cell" : spec.id === "select" ? "default" : "crosshair";

  // Editor placement in container pixels.
  let editor: ReactNode = null;
  if (editing) {
    if (editing.type === "shape") {
      const s = shapes.get(editing.id);
      if (s) {
        const isText = s.kind === "text";
        const pad = isText ? 0 : textPad(s);
        editor = (
          <TextEditor
            key={editing.id}
            initial={editing.initial}
            rect={{ x: (s.x + pad) * z + cam.x, y: s.y * z + cam.y, w: isText ? Math.max(s.w * z + s.style.fontSize * z * 2, 80) : Math.max(24, (s.w - pad * 2) * z), h: Math.max(s.h * z, s.style.fontSize * z * LINE_HEIGHT) }}
            rotation={s.rotation}
            fontSize={s.style.fontSize * z}
            align={isText ? "start" : "center"}
            multiline
            color={isText ? colorVar(s.style.stroke) : "var(--foreground)"}
            onInput={onEditInput}
            onCommit={finishEdit}
          />
        );
      }
    } else {
      const c = doc.connectors.find((x) => x.id === editing.id);
      if (c) {
        const g = geoOf(c);
        const fs = Math.round(c.style.fontSize * 0.8);
        const w = Math.max(140, textWidth(c.label, fs) + 40) * z;
        const h = fs * 2 * z;
        editor = <TextEditor key={editing.id} initial={editing.initial} rect={{ x: g.mid.x * z + cam.x - w / 2, y: g.mid.y * z + cam.y - h / 2, w, h }} rotation={0} fontSize={fs * z} align="center" multiline={false} color="var(--foreground)" onCommit={finishEdit} />;
      }
    }
  }

  const drawingTool = spec.id !== "select" && spec.id !== "hand" && spec.id !== "eraser";
  const panelStyle: ShapeStyle = selShapes[0]?.style ?? selConns[0]?.style ?? current;
  const panelConn = selConns[0] ?? (selShapes.length === 0 && (spec.id === "arrow" || spec.id === "line") ? { route, head: spec.id === "line" ? ("none" as Head) : ("arrow" as Head), tail: "none" as Head } : null);
  const wantsPanel = selection.length > 0 || drawingTool;
  const panelVisible = wantsPanel && (!compact || panelOpen);

  const menuItems: MenuItem[] = selection.length
    ? [
        { label: "Cut", shortcut: "Ctrl X", icon: Scissors, onSelect: () => (copySelection(), removeSelection()) },
        { label: "Copy", shortcut: "Ctrl C", icon: Copy, onSelect: () => (copySelection(), announce("Copied")) },
        { label: "Paste", shortcut: "Ctrl V", icon: ClipboardPaste, disabled: !clipboard.current, onSelect: () => clipboard.current && pasteData(clipboard.current) },
        { label: "Duplicate", shortcut: "Ctrl D", icon: Copy, onSelect: () => duplicate() },
        "separator",
        { label: "Bring to front", shortcut: "Ctrl Shift ]", icon: BringToFront, onSelect: () => reorder("front") },
        { label: "Bring forward", shortcut: "Ctrl ]", icon: ArrowUp, onSelect: () => reorder("forward") },
        { label: "Send backward", shortcut: "Ctrl [", icon: ArrowDown, onSelect: () => reorder("backward") },
        { label: "Send to back", shortcut: "Ctrl Shift [", icon: SendToBack, onSelect: () => reorder("back") },
        "separator",
        selShapes.some((s) => s.group)
          ? { label: "Ungroup", shortcut: "Ctrl Shift G", icon: Ungroup, onSelect: ungroup }
          : { label: "Group", shortcut: "Ctrl G", icon: Group, disabled: selShapes.length < 2, onSelect: group },
        { label: anyLocked ? "Unlock" : "Lock", shortcut: "Ctrl Shift L", icon: anyLocked ? LockOpen : Lock, disabled: !selShapes.length, onSelect: toggleLock },
        "separator",
        { label: "Delete", shortcut: "Del", icon: Trash, danger: true, onSelect: removeSelection },
      ]
    : [
        { label: "Paste", shortcut: "Ctrl V", icon: ClipboardPaste, disabled: !clipboard.current, onSelect: () => clipboard.current && pasteData(clipboard.current) },
        { label: "Select all", shortcut: "Ctrl A", icon: MousePointer2, onSelect: selectAll },
        { label: "Zoom to fit", shortcut: "Shift 1", icon: Maximize, onSelect: () => zoomToFit() },
        "separator",
        { label: "Snap to grid", icon: Magnet, checked: snap, onSelect: () => setSnap((s) => !s) },
      ];
  const mainItems: MenuItem[] = [
    { label: "Open…", icon: FolderOpen, onSelect: () => fileRef.current?.click() },
    { label: "Save as JSON", icon: Save, onSelect: () => downloadBlob(new Blob([JSON.stringify(hist.get(), null, 2)], { type: "application/json" }), `${fileName}.json`) },
    { label: "Export SVG", icon: Download, onSelect: () => setExportReq("svg") },
    { label: "Export PNG", icon: ImageDown, onSelect: () => setExportReq("png") },
    "separator",
    { label: "Snap to grid", icon: Magnet, checked: snap, onSelect: () => setSnap((s) => !s) },
    { label: "Minimap", icon: MapIcon, checked: minimap, onSelect: () => setMinimap((s) => !s) },
    { label: "Zoom to fit", shortcut: "Shift 1", icon: Maximize, onSelect: () => zoomToFit() },
    "separator",
    { label: "Clear board", icon: Trash, danger: true, disabled: !doc.shapes.length && !doc.connectors.length, onSelect: () => (commit(emptyDoc(), "Board cleared — undo brings it back"), setSelection([])) },
  ];
  const menuH = menuItems.reduce((n, it) => n + (it === "separator" ? 9 : 36), 8);
  const hintList = hints === false ? [] : (hints ?? DEFAULT_HINTS);

  return (
    <div
      ref={pz.ref}
      tabIndex={0}
      role="application"
      aria-roledescription="whiteboard"
      aria-label={`${label}, ${doc.shapes.length} shape${doc.shapes.length === 1 ? "" : "s"}. Tab moves through shapes; arrow keys nudge; Enter edits text.`}
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        const hit = readHit(e.target);
        if (!hit || (hit.kind !== "shape" && hit.kind !== "conn") || pointerActive.current) return;
        if (!selRef.current.includes(hit.id)) {
          setToolState("select");
          setSelection(hit.kind === "shape" ? expandGroups([hit.id]) : [hit.id]);
        }
        const s = shapes.get(hit.id);
        if (s) pz.reveal(shapeBounds(s));
      }}
      onCopy={(e) => {
        if (isTyping(e.target) || !selRef.current.length) return;
        const data = copySelection();
        if (!data) return;
        e.preventDefault();
        e.clipboardData.setData("text/plain", JSON.stringify({ motionWhiteboard: 1, ...data }));
        announce("Copied");
      }}
      onCut={(e) => {
        if (isTyping(e.target) || !selRef.current.length) return;
        const data = copySelection();
        if (!data) return;
        e.preventDefault();
        e.clipboardData.setData("text/plain", JSON.stringify({ motionWhiteboard: 1, ...data }));
        removeSelection();
      }}
      onPaste={(e) => {
        if (isTyping(e.target)) return;
        e.preventDefault();
        pasteText(e.clipboardData.getData("text/plain"));
      }}
      className={cn("relative isolate size-full min-h-0 touch-none select-none overflow-hidden bg-background outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50", className)}
      style={{ cursor }}
    >
      <svg
        className="absolute inset-0 block size-full"
        style={{ direction: "ltr" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={cancelGesture}
        onPointerLeave={() => !busy && setHover(null)}
        onDoubleClick={(e) => {
          // The pointer was captured by the svg, so hit-test by geometry rather than event target.
          if (editing) return;
          const p = pz.toWorld(e.clientX, e.clientY);
          const zz = pz.cam.current.z;
          const d = hist.get();
          const map = shapeMap(d);
          const c = [...d.connectors].reverse().find((x) => distToPolyline(p, geoOf(x, map).points) < 8 / zz);
          const s = topShapeAt(p, 2 / zz);
          if (c && (!s || distToPolyline(p, geoOf(c, map).points) < 4 / zz)) startEdit(c.id);
          else if (s) startEdit(s.id);
          else if (spec.id === "select") addTextAt(p);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          cancelGesture();
          const hit = readHit(e.target);
          openMenuAt(e.clientX, e.clientY, hit && (hit.kind === "shape" || hit.kind === "conn") ? hit.id : undefined);
        }}
      >
        {showGrid && <DotGrid camera={cam} gap={GRID} />}
        <g transform={`translate(${f(cam.x)} ${f(cam.y)}) scale(${z})`}>
          <g ref={contentRef}>
            {visibleShapes.map((s) => (
              <ShapeView key={s.id} shape={s} sketchy={sketchy} fresh={fresh.current.has(s.id)} hideText={editing?.id === s.id} fading={fading.has(s.id)} selected={selSet.has(s.id)} />
            ))}
            {visibleConns.map(([c, g]) => (
              <ConnectorView key={c.id} c={c} geo={g} sketchy={sketchy} fresh={fresh.current.has(c.id)} hideLabel={editing?.id === c.id} fading={fading.has(c.id)} selected={selSet.has(c.id)} describe={describeConn(c)} />
            ))}
          </g>

          {/* Overlay: hover, selection, handles, guides, marquee. Never exported. */}
          <g>
            {hover && hover !== single?.id && !busy && !selSet.has(hover) && shapes.get(hover) && (() => {
              const s = shapes.get(hover)!;
              return <path d={shapePath(s.kind, s.w, s.h, s.style.round).body} transform={`translate(${f(s.x)} ${f(s.y)}) rotate(${f(s.rotation / DEG)} ${f(s.w / 2)} ${f(s.h / 2)})`} fill="none" strokeWidth={1.5 / z} pointerEvents="none" style={{ stroke: "color-mix(in oklch, var(--primary) 55%, transparent)" }} />;
            })()}

            {selConns.map((c) => {
              const g = geoOf(c);
              return (
                <g key={c.id}>
                  <path d={g.d} fill="none" strokeWidth={c.style.strokeWidth + 7 / z} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" style={{ stroke: "color-mix(in oklch, var(--primary) 28%, transparent)" }} />
                  {selConns.length === 1 && selShapes.length === 0 &&
                    (["from", "to"] as const).map((which) => {
                      const pt = which === "from" ? g.start : g.end;
                      const bound = !!c[which].shape;
                      return (
                        <circle key={which} data-wb="endpoint" data-id={c.id} data-which={which} cx={pt.x} cy={pt.y} r={6 / z} strokeWidth={2 / z} className="cursor-move" style={{ fill: bound ? "var(--primary)" : "var(--card)", stroke: "var(--primary)" }} />
                      );
                    })}
                </g>
              );
            })}

            {portShape && (
              <g transform={`translate(${f(portShape.x)} ${f(portShape.y)})${portShape.rotation ? ` rotate(${f(portShape.rotation / DEG)} ${f(portShape.w / 2)} ${f(portShape.h / 2)})` : ""}`}>
                {(() => {
                  const m = (portShape.id === single?.id ? (plus ? 44 : 38) : plus ? 36 : 26) / z;
                  const w = portShape.w;
                  const h = portShape.h;
                  return <path data-wb="halo" data-id={portShape.id} d={`M${-m} ${-m}H${w + m}V${h + m}H${-m}Z M0 0V${h}H${w}V0Z`} fillRule="evenodd" fill="transparent" />;
                })()}
                {SIDES.map((side) => {
                  // Clear of the resize handles when the shape is selected.
                  const off = (portShape.id === single?.id ? (plus ? 30 : 26) : plus ? 22 : 13) / z;
                  const d = SIDE_DIR[side];
                  const px = portShape.w / 2 + d.x * (portShape.w / 2 + off);
                  const py = portShape.h / 2 + d.y * (portShape.h / 2 + off);
                  return (
                    <g key={side} data-wb="port" data-id={portShape.id} data-side={side} transform={`translate(${f(px)} ${f(py)}) scale(${1 / z})`} className="cursor-crosshair">
                      <circle r={plus ? 13 : 10} fill="transparent" />
                      <motion.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 700, damping: 30 }} whileHover={{ scale: 1.25 }}>
                        <circle r={plus ? 9 : 4.5} strokeWidth={1.5} style={{ fill: plus ? "var(--primary)" : "var(--card)", stroke: "var(--primary)" }} />
                        {plus && <path d="M-4 0H4M0 -4V4" strokeWidth={1.8} strokeLinecap="round" style={{ stroke: "var(--primary-foreground)" }} />}
                      </motion.g>
                    </g>
                  );
                })}
              </g>
            )}

            {showSelection && selBounds && (
              <motion.g key={selection.join(",")} initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 30 }} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
                {(() => {
                  const frame = single ?? { x: selBounds.x, y: selBounds.y, w: selBounds.w, h: selBounds.h, rotation: 0 };
                  const pad = 4 / z;
                  const fw = frame.w + pad * 2;
                  const fh = frame.h + pad * 2;
                  const canTransform = !anyLocked && !(selShapes.length === 0);
                  const showSides = fw * z > 40 && fh * z > 40;
                  return (
                    <g transform={`translate(${f(frame.x - pad)} ${f(frame.y - pad)})${frame.rotation ? ` rotate(${f(frame.rotation / DEG)} ${f(fw / 2)} ${f(fh / 2)})` : ""}`}>
                      <rect data-wb={single ? undefined : "frame"} width={fw} height={fh} rx={3 / z} fill={single ? "none" : "transparent"} strokeWidth={1.5 / z} strokeDasharray={single ? undefined : `${4 / z} ${3 / z}`} pointerEvents={single ? "none" : "all"} style={{ stroke: "var(--primary)" }} />
                      {anyLocked && <Lock x={fw - 6 / z} y={-20 / z} width={14 / z} height={14 / z} style={{ color: "var(--primary)" }} aria-hidden />}
                      {canTransform && (
                        <>
                          {/* Rotate handle off the top-end corner, clear of the connection dots. */}
                          <line x1={fw} y1={0} x2={fw + 12 / z} y2={-12 / z} strokeWidth={1.5 / z} pointerEvents="none" style={{ stroke: "var(--primary)" }} />
                          <circle data-wb="rotate" cx={fw + 16 / z} cy={-16 / z} r={6 / z} strokeWidth={1.5 / z} className="cursor-grab" style={{ fill: "var(--card)", stroke: "var(--primary)" }} />
                          {HANDLES.filter((h) => showSides || h.length === 2).map((h) => {
                            const cx = h.includes("w") ? 0 : h.includes("e") ? fw : fw / 2;
                            const cy = h.includes("n") ? 0 : h.includes("s") ? fh : fh / 2;
                            return <rect key={h} data-wb="handle" data-h={h} x={cx - hs / 2} y={cy - hs / 2} width={hs} height={hs} rx={2 / z} strokeWidth={1.5 / z} style={{ fill: "var(--card)", stroke: "var(--primary)", cursor: HANDLE_CURSOR[h] }} />;
                          })}
                        </>
                      )}
                    </g>
                  );
                })()}
              </motion.g>
            )}

            {dropTarget && shapes.get(dropTarget.id) && (() => {
              const s = shapes.get(dropTarget.id)!;
              const pad = 5 / z;
              return (
                <g pointerEvents="none" transform={`translate(${f(s.x)} ${f(s.y)})${s.rotation ? ` rotate(${f(s.rotation / DEG)} ${f(s.w / 2)} ${f(s.h / 2)})` : ""}`}>
                  <rect x={-pad} y={-pad} width={s.w + pad * 2} height={s.h + pad * 2} rx={8 / z} fill="none" strokeWidth={2 / z} style={{ stroke: "var(--primary)" }} />
                  {SIDES.map((side) => {
                    const d = SIDE_DIR[side];
                    const on = dropTarget.side === side;
                    return <circle key={side} cx={s.w / 2 + (d.x * s.w) / 2} cy={s.h / 2 + (d.y * s.h) / 2} r={(on ? 6 : 3.5) / z} strokeWidth={1.5 / z} style={{ fill: on ? "var(--primary)" : "var(--card)", stroke: "var(--primary)" }} />;
                  })}
                </g>
              );
            })()}

            {guides.map((l, i) => (
              <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} strokeWidth={1 / z} pointerEvents="none" style={{ stroke: "var(--chart-4)" }} />
            ))}
            {marquee && <rect x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} strokeWidth={1 / z} pointerEvents="none" style={{ fill: "color-mix(in oklch, var(--primary) 8%, transparent)", stroke: "color-mix(in oklch, var(--primary) 70%, transparent)" }} />}
          </g>
        </g>
      </svg>

      {editor}

      {/* Top row: file menu + history, the tools, and room for the host's corner button. */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start gap-2">
        <div className={cn("pointer-events-auto relative flex shrink-0 items-center p-1", floatingPanel)}>
          <button type="button" className={iconButton} aria-label="Board menu" aria-haspopup="menu" aria-expanded={mainMenu} onClick={() => setMainMenu((o) => !o)}>
            <Menu className="size-[18px]" />
          </button>
          <button type="button" className={iconButton} aria-label="Undo" title="Undo (Ctrl Z)" disabled={!hist.canUndo()} onClick={() => (hist.undo(), announce("Undone"))}>
            <Undo2 className="size-[18px]" />
          </button>
          <button type="button" className={iconButton} aria-label="Redo" title="Redo (Ctrl Shift Z)" disabled={!hist.canRedo()} onClick={() => (hist.redo(), announce("Redone"))}>
            <Redo2 className="size-[18px]" />
          </button>
          {compact && wantsPanel && (
            <button type="button" className={cn(iconButton, panelOpen && "bg-muted")} aria-label="Style" aria-expanded={panelOpen} onClick={() => setPanelOpen((o) => !o)}>
              <span className="size-4 rounded-full border-2" style={{ borderColor: colorVar(panelStyle.stroke === "none" ? "foreground" : panelStyle.stroke), background: fillVar(panelStyle.fill, 60) === "none" ? "transparent" : fillVar(panelStyle.fill, 60) }} />
            </button>
          )}
          {toolbarExtra?.(api)}
          <AnimatePresence>{mainMenu && <PopMenu label="Board" items={mainItems} onClose={closeMenus} style={{ top: "calc(100% + 6px)", insetInlineStart: 0, maxHeight: Math.max(160, pz.size.h - 80) }} />}</AnimatePresence>
        </div>
        <div className="flex min-w-0 flex-1 justify-center">
          <Toolbar tools={tools} active={tool} onPick={(k) => setTool(k)} className="pointer-events-auto" />
        </div>
        <div className="w-9 shrink-0" aria-hidden />
      </div>

      <AnimatePresence>
        {panelVisible && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, x: -8, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -8, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 520, damping: 36 }}
            role="region"
            aria-label="Style"
            className={cn("absolute start-3 top-[4.25rem] z-10 max-h-[calc(100%-9.5rem)] overflow-y-auto", floatingPanel)}
          >
            <StylePanel
              style={panelStyle}
              showFill={selShapes.length > 0 ? selShapes.some((s) => s.kind !== "text" && s.kind !== "draw") : spec.id === "shape" || spec.id === "sticky"}
              showCorners={selShapes.length > 0 ? selShapes.some((s) => s.kind === "rect" || s.kind === "sticky") : spec.kind === "rect"}
              showText={selShapes.length > 0 ? selShapes.some((s) => s.kind !== "draw") || selConns.length > 0 : spec.id !== "draw"}
              conn={panelConn}
              sketchyForced={sketchy}
              locked={anyLocked}
              canEdit={!anyLocked}
              onStyle={applyStyle}
              onConn={applyConn}
              actions={selection.length ? { forward: () => reorder("forward"), backward: () => reorder("backward"), duplicate: () => duplicate(), remove: removeSelection, lock: toggleLock } : null}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom row: zoom, hints, minimap. */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-end gap-2">
        <ZoomControls className="pointer-events-auto shrink-0" zoom={z} onZoomIn={() => pz.zoomStep(1)} onZoomOut={() => pz.zoomStep(-1)} onReset={() => pz.zoomTo(1)} onFit={() => zoomToFit()} />
        <div className="flex min-w-0 flex-1 justify-center">
          {!compact && hintList.length > 0 && (
            <p className="hidden truncate rounded-full bg-background/80 px-3 py-1.5 text-[11px] text-muted-foreground backdrop-blur md:block">
              {hintList.map((h, i) => (
                <span key={h}>
                  {i > 0 && <span className="mx-1.5 opacity-50">·</span>}
                  {h}
                </span>
              ))}
            </p>
          )}
        </div>
        <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-2">
          <AnimatePresence>
            {minimap && !compact && (
              <motion.div key="mini" dir="ltr" initial={{ opacity: 0, scale: 0.94, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 6, transition: { duration: 0.12 } }} transition={{ type: "spring", stiffness: 500, damping: 34 }} className={cn("overflow-hidden p-1", floatingPanel)} style={{ transformOrigin: "bottom right" }}>
                <Minimap doc={doc} camera={cam} size={pz.size} onCenter={(p) => pz.setCamera({ z: pz.cam.current.z, x: pz.size.w / 2 - p.x * pz.cam.current.z, y: pz.size.h / 2 - p.y * pz.cam.current.z })} />
              </motion.div>
            )}
          </AnimatePresence>
          {!compact && (
            <button type="button" className={cn(iconButton, floatingPanel, "size-10", minimap && "text-primary")} aria-label={minimap ? "Hide minimap" : "Show minimap"} aria-pressed={minimap} onClick={() => setMinimap((m) => !m)}>
              <MapIcon className="size-4" />
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {menu && (
          <PopMenu
            label="Actions"
            items={menuItems}
            onClose={closeMenus}
            style={{ left: clamp(menu.x, 8, Math.max(8, pz.size.w - 232)), top: clamp(menu.y, 8, Math.max(8, pz.size.h - Math.min(menuH, pz.size.h - 16) - 8)), transformOrigin: "top left" }}
          />
        )}
      </AnimatePresence>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        tabIndex={-1}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            const parsed = parseDoc(JSON.parse(await file.text()) as unknown);
            if (!parsed) return announce("That file is not a board");
            commit(parsed, "Board opened");
            setSelection([]);
            window.requestAnimationFrame(() => pz.fitTo(docBounds(parsed), compact ? 40 : 88, true, 1));
          } catch {
            announce("Could not read that file");
          }
        }}
      />
      {liveNode}
    </div>
  );
}
