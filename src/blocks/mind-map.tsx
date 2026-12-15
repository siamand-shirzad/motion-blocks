// Mind map: a central topic with branches laid out automatically to both sides, each
// top-level branch in its own colour with curved connectors that taper outward.
// Keyboard first: Tab adds a child, Enter adds a sibling, F2 / double-click / just typing
// renames, Delete removes, "/" folds a branch (a count shows what is hidden), arrow keys
// walk the map (left/right follow the branch outward or back), ⌘/Ctrl+Z undoes.
// Drag a topic onto another to move it there, drag it up or down to reorder, or across
// the centre to switch sides. The canvas pans and zooms like the whiteboard (it uses the
// same camera hook). Topics glide to their new places when the layout changes.
// Accessibility: the map is a tree (role="tree", treeitems with level, expanded and
// selected states) with one roving tab stop; changes are announced politely. Tab is only
// taken over while a topic is selected: press Escape and Tab leaves the map as usual.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CornerDownRight, ListTree, Redo2, Trash, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";
import {
  DotGrid,
  LINE_HEIGHT,
  TextEditor,
  ZoomControls,
  floatingPanel,
  iconButton,
  textWidth,
  unionBoxes,
  useAnnouncer,
  useHistory,
  usePanZoom,
  wrapText,
  type Box,
  type ColorToken,
  type Vec,
} from "@/blocks/whiteboard";

export type MindNode = { id: string; text: string; children: MindNode[]; collapsed?: boolean; side?: "left" | "right" };

export type MindMapProps = {
  defaultValue?: MindNode;
  onChange?: (root: MindNode) => void;
  /** Horizontal gap between a topic and its children, px. */
  spacing?: number;
  /** Thickness of the main branches, px. */
  branchWidth?: number;
  /** Colour each top-level branch differently (otherwise everything uses the primary colour). */
  colorful?: boolean;
  label?: string;
  className?: string;
};

/* ------------------------------------------------------------------------------------ */
/* Tree helpers                                                                         */
/* ------------------------------------------------------------------------------------ */

let seq = 0;
const newId = () => `m_${Date.now().toString(36)}${(seq++).toString(36)}`;

function updateNode(n: MindNode, id: string, fn: (n: MindNode) => MindNode): MindNode {
  if (n.id === id) return fn(n);
  let changed = false;
  const children = n.children.map((c) => {
    const u = updateNode(c, id, fn);
    if (u !== c) changed = true;
    return u;
  });
  return changed ? { ...n, children } : n;
}
function findNode(n: MindNode, id: string, parent: MindNode | null = null): { node: MindNode; parent: MindNode | null } | null {
  if (n.id === id) return { node: n, parent };
  for (const c of n.children) {
    const r = findNode(c, id, n);
    if (r) return r;
  }
  return null;
}
const removeNode = (n: MindNode, id: string): MindNode => ({ ...n, children: n.children.filter((c) => c.id !== id).map((c) => removeNode(c, id)) });
const insertNode = (root: MindNode, parentId: string, node: MindNode, index?: number): MindNode =>
  updateNode(root, parentId, (p) => {
    const children = [...p.children];
    children.splice(index ?? children.length, 0, node);
    return { ...p, children, collapsed: false };
  });
const contains = (n: MindNode, id: string): boolean => n.id === id || n.children.some((c) => contains(c, id));
const count = (n: MindNode): number => n.children.reduce((s, c) => s + 1 + count(c), 0);

/* ------------------------------------------------------------------------------------ */
/* Layout                                                                               */
/* ------------------------------------------------------------------------------------ */

type Placed = { id: string; node: MindNode; x: number; y: number; w: number; h: number; depth: number; side: 1 | -1; branch: number; parentId: string | null; lines: string[]; font: number; weight: number };
const LEVELS = [
  { font: 20, weight: 650, padX: 24, padY: 15, maxW: 240, minW: 140 },
  { font: 15, weight: 600, padX: 16, padY: 9, maxW: 190, minW: 64 },
  { font: 14, weight: 500, padX: 6, padY: 5, maxW: 200, minW: 36 },
];

function measureNode(n: MindNode, depth: number) {
  const st = LEVELS[Math.min(depth, 2)];
  const lines = wrapText(n.text.trim() || "Untitled", st.maxW, st.font, st.weight);
  const w = Math.max(st.minW, Math.max(...lines.map((l) => textWidth(l, st.font, st.weight))) + st.padX * 2);
  const h = lines.length * st.font * LINE_HEIGHT + st.padY * 2;
  return { w: Math.ceil(w), h: Math.ceil(h), lines, font: st.font, weight: st.weight };
}

/** Gives top-level branches without a side one, balancing the two sides by size. */
function assignSides(root: MindNode): MindNode {
  if (root.children.every((c) => c.side)) return root;
  let right = 0;
  let left = 0;
  const children = root.children.map((c) => {
    const weight = 1 + count(c);
    const side = c.side ?? (right <= left ? "right" : "left");
    if (side === "right") right += weight;
    else left += weight;
    return c.side ? c : { ...c, side };
  });
  return { ...root, children };
}

/**
 * Root in the middle; each side stacks its branches vertically, every subtree getting a
 * band as tall as its visible descendants need, with children centred on their parent.
 */
function layoutMap(root: MindNode, hGap: number, vGap: number): Placed[] {
  const out: Placed[] = [];
  const sizes = new Map<string, ReturnType<typeof measureNode>>();
  const size = (n: MindNode, depth: number) => {
    let m = sizes.get(n.id);
    if (!m) sizes.set(n.id, (m = measureNode(n, depth)));
    return m;
  };
  const bands = new Map<string, number>();
  const band = (n: MindNode, depth: number): number => {
    const cached = bands.get(n.id);
    if (cached !== undefined) return cached;
    const m = size(n, depth);
    const kids = n.collapsed ? [] : n.children;
    const b = kids.length ? Math.max(m.h, kids.reduce((s, c) => s + band(c, depth + 1), 0) + vGap * (kids.length - 1)) : m.h;
    bands.set(n.id, b);
    return b;
  };
  const place = (n: MindNode, depth: number, side: 1 | -1, branch: number, edge: number, cy: number, parentId: string) => {
    const m = size(n, depth);
    const x = side > 0 ? edge : edge - m.w;
    out.push({ id: n.id, node: n, x, y: cy - m.h / 2, w: m.w, h: m.h, depth, side, branch, parentId, lines: m.lines, font: m.font, weight: m.weight });
    if (n.collapsed || !n.children.length) return;
    const total = n.children.reduce((s, c) => s + band(c, depth + 1), 0) + vGap * (n.children.length - 1);
    let top = cy - total / 2;
    for (const c of n.children) {
      const b = band(c, depth + 1);
      place(c, depth + 1, side, branch, side > 0 ? x + m.w + hGap : x - hGap, top + b / 2, n.id);
      top += b + vGap;
    }
  };
  const rm = size(root, 0);
  out.push({ id: root.id, node: root, x: -rm.w / 2, y: -rm.h / 2, w: rm.w, h: rm.h, depth: 0, side: 1, branch: -1, parentId: null, lines: rm.lines, font: rm.font, weight: rm.weight });
  if (root.collapsed) return out;
  for (const dir of [1, -1] as const) {
    const kids = root.children.map((c, i) => ({ c, i })).filter(({ c }) => (c.side === "left" ? -1 : 1) === dir);
    const total = kids.reduce((s, { c }) => s + band(c, 1), 0) + vGap * 1.6 * Math.max(0, kids.length - 1);
    let top = -total / 2;
    for (const { c, i } of kids) {
      const b = band(c, 1);
      place(c, 1, dir, i, dir > 0 ? rm.w / 2 + hGap * 1.25 : -rm.w / 2 - hGap * 1.25, top + b / 2, root.id);
      top += b + vGap * 1.6;
    }
  }
  return out;
}

/** Where a branch leaves a topic (outer edge) and where it arrives (inner edge, or the underline). */
function anchors(p: Placed, outward: boolean, side: 1 | -1 = p.side): Vec {
  // Main branches start just inside the central topic, on the side they grow toward.
  if (p.depth === 0) return { x: side > 0 ? p.x + p.w - 8 : p.x + 8, y: p.y + p.h / 2 };
  const x = outward === side > 0 ? p.x + p.w : p.x;
  return { x, y: p.depth === 1 ? p.y + p.h / 2 : p.y + p.h };
}
function branchPath(a: Vec, b: Vec): string {
  const dx = (b.x - a.x) * 0.55;
  const r = (n: number) => Math.round(n * 10) / 10;
  return `M${r(a.x)} ${r(a.y)}C${r(a.x + dx)} ${r(a.y)} ${r(b.x - dx)} ${r(b.y)} ${r(b.x)} ${r(b.y)}`;
}

/* ------------------------------------------------------------------------------------ */
/* Sample                                                                               */
/* ------------------------------------------------------------------------------------ */

type Seed = string | [string, Seed[]?, Partial<MindNode>?];
function grow(seed: Seed, path: string): MindNode {
  const [text, kids = [], extra = {}] = typeof seed === "string" ? [seed] : seed;
  return { id: `mm-${path}`, text, children: kids.map((k, i) => grow(k, `${path}-${i}`)), ...extra };
}
/** "Product launch": audience, message, channels, timeline, pricing and risks. */
export function productLaunchMap(): MindNode {
  return assignSides(
    grow(
      [
        "Product launch",
        [
          ["Audience", ["Indie designers", "Small agencies", "Design students"]],
          ["Messaging", ["Faster handoff", ["Proof points", ["3× fewer review rounds", "40 beta teams"]]]],
          ["Channels", ["Launch video", "Product Hunt", "Newsletter", "Partner webinars"]],
          ["Timeline", ["Private beta · May 6", "Pricing page · May 20", "Public launch · June 3"]],
          ["Pricing", ["Free for 3 projects", "Pro · $12 / month", "Team · $29 / seat"]],
          ["Risks", ["Onboarding drop-off", "Support load in week one"], { collapsed: true }],
        ],
      ],
      "0",
    ),
  );
}

/* ------------------------------------------------------------------------------------ */
/* Component                                                                            */
/* ------------------------------------------------------------------------------------ */

const BRANCH: ColorToken[] = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"];
type Drag = { id: string; start: Vec; delta: Vec; active: boolean; pointerId: number; target: string | null };

export function MindMap({ defaultValue, onChange, spacing = 56, branchWidth = 3, colorful = true, label = "Mind map", className }: MindMapProps) {
  const reduced = useReducedMotion();
  const [root, hist] = useHistory<MindNode>(() => assignSides(defaultValue ?? productLaunchMap()));
  const dragRef = useRef<Drag | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const pz = usePanZoom({ minZoom: 0.2, maxZoom: 3, onGestureStart: () => ((dragRef.current = null), setDrag(null)) });
  const cam = pz.camera;
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; initial: string; isNew: boolean; selectAll: boolean } | null>(null);
  const [liveNode, announce] = useAnnouncer();
  const treeRef = useRef<SVGGElement>(null);
  const seen = useRef(new Set<string>());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    onChangeRef.current?.(root);
  }, [root]);

  const placed = useMemo(() => layoutMap(root, spacing, Math.round(spacing * 0.2 + 6)), [root, spacing]);
  const byId = useMemo(() => new Map(placed.map((p) => [p.id, p] as const)), [placed]);
  const bounds = useMemo(() => unionBoxes(placed.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h }))), [placed]);

  // Fit once the container has a size.
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || !pz.size.w || !bounds) return;
    fitted.current = true;
    pz.fitTo(bounds, pz.size.w < 640 ? 28 : 72, false, 1);
  }, [pz, pz.size.w, bounds]);

  // Remember which topics existed, so new ones can grow out of their parent.
  useEffect(() => {
    for (const p of placed) seen.current.add(p.id);
  });

  // Keep DOM focus on the selected topic (roving tab stop), except while typing.
  useEffect(() => {
    if (!selected || editing) return;
    const el = treeRef.current?.querySelector<SVGGElement>(`[data-mm-node="${CSS.escape(selected)}"]`);
    if (el && pz.ref.current?.contains(document.activeElement) && document.activeElement !== el) el.focus({ preventScroll: true });
    const p = byId.get(selected);
    if (p) pz.reveal({ x: p.x, y: p.y, w: p.w, h: p.h });
  }, [selected, editing, byId, pz]);

  /* ---------------------------------- edits ---------------------------------- */

  const addTopic = (mode: "child" | "sibling") => {
    const cur = hist.get();
    const sel = selected ?? cur.id;
    const found = findNode(cur, sel);
    if (!found) return;
    const node: MindNode = { id: newId(), text: "", children: [] };
    let next: MindNode;
    if (mode === "child" || !found.parent) {
      if (found.node.id === cur.id) {
        // A new main branch goes to the lighter side.
        const r = cur.children.filter((c) => c.side !== "left").reduce((s, c) => s + 1 + count(c), 0);
        const l = cur.children.filter((c) => c.side === "left").reduce((s, c) => s + 1 + count(c), 0);
        node.side = r <= l ? "right" : "left";
      }
      next = insertNode(cur, found.node.id, node);
    } else {
      const parent = found.parent;
      if (parent.id === cur.id) node.side = found.node.side;
      next = insertNode(cur, parent.id, node, parent.children.findIndex((c) => c.id === sel) + 1);
    }
    hist.begin();
    hist.set(next, "silent");
    setSelected(node.id);
    setEditing({ id: node.id, initial: "", isNew: true, selectAll: true });
  };
  const removeTopic = () => {
    const cur = hist.get();
    if (!selected || selected === cur.id) return;
    const found = findNode(cur, selected);
    if (!found?.parent) return;
    const siblings = found.parent.children;
    const i = siblings.findIndex((c) => c.id === selected);
    const nextSel = siblings[i + 1]?.id ?? siblings[i - 1]?.id ?? found.parent.id;
    hist.set(removeNode(cur, selected), "record");
    setSelected(nextSel);
    const n = count(found.node);
    announce(`Deleted “${found.node.text || "topic"}”${n ? ` and ${n} subtopic${n === 1 ? "" : "s"}` : ""}`);
  };
  const toggle = (id: string) => {
    const cur = hist.get();
    const found = findNode(cur, id);
    if (!found || !found.node.children.length) return;
    const collapsed = !found.node.collapsed;
    hist.set(updateNode(cur, id, (n) => ({ ...n, collapsed })), "record");
    announce(`${collapsed ? "Folded" : "Unfolded"} “${found.node.text}”, ${count(found.node)} hidden topic${count(found.node) === 1 ? "" : "s"}${collapsed ? "" : " shown"}`);
  };
  const startEdit = (id: string, initial?: string) => {
    const n = findNode(hist.get(), id)?.node;
    if (!n) return;
    hist.begin();
    setSelected(id);
    setEditing({ id, initial: initial ?? n.text, isNew: false, selectAll: initial === undefined });
  };
  const commitEdit = (text: string) => {
    const ed = editing;
    setEditing(null);
    if (!ed) return;
    const clean = text.trim();
    if (!clean && ed.isNew) {
      const parent = findNode(hist.get(), ed.id)?.parent;
      hist.cancel();
      setSelected(parent?.id ?? null);
    } else {
      if (clean) hist.set(updateNode(hist.get(), ed.id, (n) => ({ ...n, text: clean })), "silent");
      hist.end();
      if (ed.isNew) announce(`Added “${clean}”`);
      else if (clean !== ed.initial) announce(`Renamed to “${clean}”`);
    }
    const focusId = !clean && ed.isNew ? null : ed.id;
    window.requestAnimationFrame(() => {
      const el = focusId ? treeRef.current?.querySelector<SVGGElement>(`[data-mm-node="${CSS.escape(focusId)}"]`) : null;
      (el ?? pz.ref.current)?.focus({ preventScroll: true });
    });
  };

  const move = (dragId: string, target: string | null, at: Vec) => {
    const cur = hist.get();
    const found = findNode(cur, dragId);
    if (!found?.parent) return;
    let node = found.node;
    if (target && target !== found.parent.id) {
      if (contains(node, target)) return;
      const t = findNode(cur, target)?.node;
      if (!t) return;
      const side: MindNode["side"] = target === cur.id ? (at.x < 0 ? "left" : "right") : undefined;
      node = { ...node, side };
      hist.set(insertNode(removeNode(cur, dragId), target, node), "record");
      announce(`Moved “${node.text}” under “${t.text}”`);
      return;
    }
    // Same parent: reorder by height, and for main branches pick the side the drop landed on.
    const parent = found.parent;
    const isMain = parent.id === cur.id;
    const side: MindNode["side"] = isMain ? (at.x < 0 ? "left" : "right") : undefined;
    const others = parent.children.filter((c) => c.id !== dragId && (!isMain || (c.side ?? "right") === side));
    const after = others.filter((c) => {
      const p = byId.get(c.id);
      return p && p.y + p.h / 2 < at.y;
    });
    const anchor = after[after.length - 1];
    const rest = parent.children.filter((c) => c.id !== dragId);
    const index = anchor ? rest.findIndex((c) => c.id === anchor.id) + 1 : others[0] ? rest.findIndex((c) => c.id === others[0].id) : rest.length;
    const moved = isMain ? { ...node, side } : node;
    const next = updateNode(cur, parent.id, (p) => {
      const children = p.children.filter((c) => c.id !== dragId);
      children.splice(Math.max(0, index), 0, moved);
      return { ...p, children };
    });
    hist.set(next, "record");
    announce(isMain && side !== node.side ? `Moved “${node.text}” to the ${side}` : `Reordered “${node.text}”`);
  };

  /* -------------------------------- keyboard --------------------------------- */

  const navigate = (key: string) => {
    const cur = selected ? byId.get(selected) : undefined;
    if (!cur) return setSelected(root.id);
    const kids = (id: string, side?: 1 | -1) => placed.filter((p) => p.parentId === id && (side === undefined || p.side === side));
    const nearestY = (list: Placed[], y: number) => list.reduce<Placed | undefined>((best, p) => (!best || Math.abs(p.y + p.h / 2 - y) < Math.abs(best.y + best.h / 2 - y) ? p : best), undefined);
    const cy = cur.y + cur.h / 2;
    if (key === "ArrowRight" || key === "ArrowLeft") {
      const dir = key === "ArrowRight" ? 1 : -1;
      if (cur.depth === 0) {
        const t = nearestY(kids(cur.id, dir), cy);
        if (t) setSelected(t.id);
      } else if (cur.side === dir) {
        if (cur.node.collapsed && cur.node.children.length) toggle(cur.id);
        else {
          const t = nearestY(kids(cur.id), cy);
          if (t) setSelected(t.id);
        }
      } else if (cur.parentId) setSelected(cur.parentId);
      return;
    }
    const dir = key === "ArrowDown" ? 1 : -1;
    const pool = placed.filter((p) => p.depth === cur.depth && p.side === cur.side && p.id !== cur.id && (p.y + p.h / 2 - cy) * dir > 0);
    const siblings = pool.filter((p) => p.parentId === cur.parentId);
    const t = nearestY(siblings.length ? siblings : pool, cy);
    if (t) setSelected(t.id);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (editing || t.tagName === "TEXTAREA" || t.tagName === "INPUT" || (t.tagName === "BUTTON" && (e.key === "Enter" || e.key === " "))) return;
    const mod = e.metaKey || e.ctrlKey;
    const stop = () => e.preventDefault();
    // Map keys only apply on the map itself, never on the toolbar or zoom buttons.
    const onMap = t === pz.ref.current || !!t.closest?.("[data-mm-node]");
    if (mod && e.key.toLowerCase() === "z") {
      stop();
      const ok = e.shiftKey ? hist.redo() : hist.undo();
      return announce(ok ? (e.shiftKey ? "Redone" : "Undone") : "Nothing to " + (e.shiftKey ? "redo" : "undo"));
    }
    if (mod && e.key.toLowerCase() === "y") return stop(), announce(hist.redo() ? "Redone" : "Nothing to redo");
    if (mod || e.altKey || !onMap) return;
    if (e.key === "Escape") {
      if (selected) {
        stop();
        setSelected(null);
        pz.ref.current?.focus({ preventScroll: true });
        announce("Selection cleared. Tab leaves the map.");
      }
      return;
    }
    if (!selected) {
      if (e.key.startsWith("Arrow") || e.key === "Enter") {
        stop();
        setSelected(root.id);
      }
      return;
    }
    if (e.key === "Tab" && !e.shiftKey) return stop(), addTopic("child");
    if (e.key === "Enter") return stop(), addTopic(e.shiftKey ? "child" : "sibling");
    if (e.key === "F2") return stop(), startEdit(selected);
    if (e.key === "Delete" || e.key === "Backspace") return stop(), removeTopic();
    if (e.key === "/") return stop(), toggle(selected);
    if (e.key.startsWith("Arrow")) return stop(), navigate(e.key);
    if (e.key.length === 1 && e.key !== " ") {
      // Type to rename, like a spreadsheet cell.
      stop();
      startEdit(selected, e.key);
    }
  };

  /* -------------------------------- pointer ---------------------------------- */

  const hitNode = (p: Vec, exclude: string | null): string | null => {
    const skip = exclude ? findNode(root, exclude)?.node : undefined;
    for (let i = placed.length - 1; i >= 0; i--) {
      const n = placed[i];
      if (skip && contains(skip, n.id)) continue;
      if (p.x >= n.x - 6 && p.x <= n.x + n.w + 6 && p.y >= n.y - 6 && p.y <= n.y + n.h + 6) return n.id;
    }
    return null;
  };
  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || editing) return;
    const el = (e.target as Element).closest<SVGElement>("[data-mm]");
    const kind = el?.dataset.mm;
    const id = el?.dataset.id ?? null;
    if (!pz.ref.current?.contains(document.activeElement)) pz.ref.current?.focus({ preventScroll: true });
    if (kind === "toggle" && id) {
      e.preventDefault();
      toggle(id);
      return;
    }
    if (kind === "node" && id) {
      setSelected(id);
      if (id === root.id) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { id, start: pz.toWorld(e.clientX, e.clientY), delta: { x: 0, y: 0 }, active: false, pointerId: e.pointerId, target: null };
      return;
    }
    if (selected) setSelected(null);
    pz.startPan(e);
  };
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const p = pz.toWorld(e.clientX, e.clientY);
    const delta = { x: p.x - d.start.x, y: p.y - d.start.y };
    if (!d.active && Math.hypot(delta.x, delta.y) * pz.cam.current.z < 5) return;
    d.active = true;
    d.delta = delta;
    d.target = hitNode(p, d.id);
    setDrag({ ...d });
  };
  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d || !d.active) return;
    move(d.id, d.target, pz.toWorld(e.clientX, e.clientY));
  };

  /* --------------------------------- render ---------------------------------- */

  const z = cam.z;
  const dragged = drag ? findNode(root, drag.id)?.node : undefined;
  const offsetOf = (id: string): Vec | null => (drag && dragged && contains(dragged, id) ? drag.delta : null);
  const colorOf = (p: Placed) => (p.depth === 0 ? "var(--primary)" : colorful ? `var(--${BRANCH[p.branch % BRANCH.length]})` : "var(--primary)");
  const spring = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 380, damping: 34 };
  const shifted = (p: Placed): Box => {
    const o = offsetOf(p.id);
    return o ? { x: p.x + o.x, y: p.y + o.y, w: p.w, h: p.h } : p;
  };

  let editor = null;
  if (editing) {
    const p = byId.get(editing.id);
    if (p) {
      const st = LEVELS[Math.min(p.depth, 2)];
      const w = Math.max(p.w, 150);
      editor = (
        <TextEditor
          key={editing.id}
          initial={editing.initial}
          selectAll={editing.selectAll}
          rect={{ x: (p.x + p.w / 2 - w / 2) * z + cam.x, y: p.y * z + cam.y, w: w * z, h: p.h * z }}
          rotation={0}
          fontSize={st.font * z}
          align="center"
          multiline={false}
          color={p.depth === 0 ? "var(--primary-foreground)" : "var(--foreground)"}
          onCommit={commitEdit}
        />
      );
    }
  }

  return (
    <div
      ref={pz.ref}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className={cn("relative isolate size-full min-h-0 touch-none select-none overflow-hidden bg-background outline-none", className)}
      style={{ cursor: pz.panning ? "grabbing" : drag ? "grabbing" : "default" }}
    >
      <svg className="absolute inset-0 block size-full" style={{ direction: "ltr" }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => ((dragRef.current = null), setDrag(null))} onDoubleClick={(e) => {
        const el = (e.target as Element).closest<SVGElement>("[data-mm=node]");
        const p = pz.toWorld(e.clientX, e.clientY);
        const id = el?.dataset.id ?? hitNode(p, null);
        if (id) startEdit(id);
      }}>
        <DotGrid camera={cam} gap={24} />
        <g transform={`translate(${cam.x} ${cam.y}) scale(${z})`}>
          {/* Branches */}
          <g fill="none" strokeLinecap="round" pointerEvents="none">
            <AnimatePresence initial={false}>
              {placed.map((p) => {
                if (!p.parentId) return null;
                const parent = byId.get(p.parentId);
                if (!parent) return null;
                const d = branchPath(anchors({ ...parent, ...shifted(parent) }, true, p.side), anchors({ ...p, ...shifted(p) }, false));
                const born = !seen.current.has(p.id);
                const from = anchors(parent, true, p.side);
                return (
                  <motion.path
                    key={`b-${p.id}`}
                    initial={born ? { d: branchPath(from, from), opacity: 0 } : false}
                    animate={{ d, opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    transition={offsetOf(p.id) ? { duration: 0 } : spring}
                    strokeWidth={p.depth === 1 ? branchWidth * 1.5 : p.depth === 2 ? branchWidth : Math.max(1, branchWidth * 0.66)}
                    style={{ stroke: colorOf(p) }}
                  />
                );
              })}
            </AnimatePresence>
          </g>

          {/* Topics */}
          <g ref={treeRef} role="tree" aria-label={label} aria-multiselectable={false}>
            <AnimatePresence initial={false}>
              {placed.map((p) => {
                const box = shifted(p);
                const sel = selected === p.id;
                const target = drag?.target === p.id;
                const born = !seen.current.has(p.id);
                const parent = p.parentId ? byId.get(p.parentId) : undefined;
                const color = colorOf(p);
                const lh = p.font * LINE_HEIGHT;
                const hidden = p.node.collapsed ? count(p.node) : 0;
                const hasKids = p.node.children.length > 0;
                const ty = p.depth >= 2 ? p.h : p.h / 2;
                return (
                  <motion.g
                    key={p.id}
                    data-mm="node"
                    data-id={p.id}
                    data-mm-node={p.id}
                    role="treeitem"
                    aria-level={p.depth + 1}
                    aria-selected={sel}
                    aria-expanded={hasKids ? !p.node.collapsed : undefined}
                    aria-label={`${p.node.text || "Untitled"}${hidden ? `, ${hidden} hidden` : ""}`}
                    tabIndex={sel || (!selected && p.depth === 0) ? 0 : -1}
                    onFocus={() => !dragRef.current && setSelected(p.id)}
                    className="cursor-pointer outline-none"
                    initial={born && parent ? { x: parent.x + parent.w / 2 - p.w / 2, y: parent.y + parent.h / 2 - p.h / 2, opacity: 0, scale: 0.5 } : false}
                    animate={{ x: box.x, y: box.y, opacity: drag?.id === p.id || offsetOf(p.id) ? 0.85 : 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.16 } }}
                    transition={offsetOf(p.id) ? { duration: 0 } : spring}
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                  >
                    {p.depth === 0 && (
                      <rect width={p.w} height={p.h} rx={p.h / 2} style={{ fill: "var(--primary)" }} strokeWidth={sel ? 3 : 0} stroke="var(--ring)" />
                    )}
                    {p.depth === 1 && (
                      <rect width={p.w} height={p.h} rx={Math.min(14, p.h / 2)} strokeWidth={sel || target ? 2.5 : 1.5} style={{ fill: `color-mix(in oklch, ${color} 16%, var(--card))`, stroke: sel || target ? "var(--ring)" : color }} />
                    )}
                    {p.depth >= 2 && (
                      <>
                        <rect x={-4} y={0} width={p.w + 8} height={p.h} rx={8} style={{ fill: sel || target ? `color-mix(in oklch, ${color} 14%, var(--card))` : "transparent", stroke: sel || target ? "var(--ring)" : "none" }} strokeWidth={1.5} />
                        <line x1={0} y1={p.h} x2={p.w} y2={p.h} strokeWidth={Math.max(1, branchWidth * 0.66)} strokeLinecap="round" style={{ stroke: color }} />
                      </>
                    )}
                    {target && p.depth === 0 && <rect x={-5} y={-5} width={p.w + 10} height={p.h + 10} rx={(p.h + 10) / 2} fill="none" strokeWidth={2.5} style={{ stroke: "var(--ring)" }} />}
                    {editing?.id !== p.id && (
                      <text textAnchor="middle" dominantBaseline="central" pointerEvents="none" style={{ fill: p.depth === 0 ? "var(--primary-foreground)" : "var(--foreground)", fontSize: p.font, fontWeight: p.weight }}>
                        {p.lines.map((l, i) => (
                          <tspan key={i} x={p.w / 2} y={p.h / 2 + (i - (p.lines.length - 1) / 2) * lh}>
                            {l}
                          </tspan>
                        ))}
                      </text>
                    )}
                    {hasKids && p.depth > 0 && (
                      <g data-mm="toggle" data-id={p.id} transform={`translate(${p.side > 0 ? p.w + 12 : -12} ${ty})`} className="cursor-pointer" aria-hidden>
                        <circle r={14} fill="transparent" />
                        <circle r={hidden ? 9 : 7} strokeWidth={1.5} style={{ fill: hidden ? color : "var(--card)", stroke: color }} />
                        {hidden ? (
                          <text textAnchor="middle" dominantBaseline="central" style={{ fill: "var(--card)", fontSize: 10, fontWeight: 700 }}>
                            {hidden > 99 ? "99+" : hidden}
                          </text>
                        ) : (
                          <path d="M-3.5 0H3.5" strokeWidth={1.6} strokeLinecap="round" style={{ stroke: color }} />
                        )}
                      </g>
                    )}
                  </motion.g>
                );
              })}
            </AnimatePresence>
          </g>
        </g>
      </svg>

      {editor}

      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start gap-2">
        <div role="toolbar" aria-label="Map" className={cn("pointer-events-auto flex items-center p-1", floatingPanel)}>
          <button type="button" className={iconButton} aria-label="Add subtopic" title="Add subtopic (Tab)" onClick={() => addTopic("child")}>
            <CornerDownRight className="size-[18px]" />
          </button>
          <button type="button" className={iconButton} aria-label="Add sibling topic" title="Add sibling (Enter)" disabled={!selected || selected === root.id} onClick={() => addTopic("sibling")}>
            <ListTree className="size-[18px]" />
          </button>
          <button type="button" className={cn(iconButton, "text-destructive")} aria-label="Delete topic" title="Delete (Del)" disabled={!selected || selected === root.id} onClick={removeTopic}>
            <Trash className="size-[18px]" />
          </button>
          <span className="mx-0.5 h-6 w-px bg-border" aria-hidden />
          <button type="button" className={iconButton} aria-label="Undo" title="Undo (Ctrl Z)" disabled={!hist.canUndo()} onClick={() => (hist.undo(), announce("Undone"))}>
            <Undo2 className="size-[18px]" />
          </button>
          <button type="button" className={iconButton} aria-label="Redo" title="Redo (Ctrl Shift Z)" disabled={!hist.canRedo()} onClick={() => (hist.redo(), announce("Redone"))}>
            <Redo2 className="size-[18px]" />
          </button>
        </div>
        <div className="flex-1" />
        <div className="w-9 shrink-0" aria-hidden />
      </div>

      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-end gap-2">
        <ZoomControls className="pointer-events-auto" zoom={z} onZoomIn={() => pz.zoomStep(1)} onZoomOut={() => pz.zoomStep(-1)} onReset={() => pz.zoomTo(1)} onFit={() => pz.fitTo(bounds, pz.size.w < 640 ? 28 : 72, true, 1)} />
        <p className="hidden min-w-0 flex-1 truncate text-center text-[11px] text-muted-foreground md:block">
          <span className="rounded-full bg-background/80 px-3 py-1.5 backdrop-blur">
            Tab adds a subtopic <span className="mx-1 opacity-50">·</span> Enter adds a sibling <span className="mx-1 opacity-50">·</span> / folds <span className="mx-1 opacity-50">·</span> Drag a topic onto another to move it
          </span>
        </p>
      </div>
      {liveNode}
    </div>
  );
}
