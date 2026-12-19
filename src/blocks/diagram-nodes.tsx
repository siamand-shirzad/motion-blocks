// Diagram nodes: a node-graph editor for workflows and automations. Nodes carry typed
// input ports (left) and output ports (right); drag from a port to another to wire them.
// Wires are bezier curves in the colour of the data they carry, with dots flowing along
// them. A wire into the wrong type is refused: the target node shakes, its port flashes
// and the reason is announced. Drag a wire off an input to unplug it; drop a new wire on
// empty canvas to open the node search already filtered to nodes that accept it, and the
// pick arrives connected. Double-click the canvas, press "/" or use "Add node" to search.
// Nodes drag by their body (optionally snapping to a grid), Delete removes the selection,
// ⌘/Ctrl+Z undoes. The canvas pans and zooms with the whiteboard's camera hook.
// Accessibility: nodes, ports and wires are focusable with descriptive labels. From the
// keyboard, press Enter on one port and then on another to connect them; arrow keys nudge
// a node; the search is a combobox with a listbox. Flow dots stop with reduced motion and
// while the editor is off screen.

import { useEffect, useId, useMemo, useRef, useState, type ComponentType, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { Bell, Boxes, Funnel, Mail, MessageSquareText, PackagePlus, Plus, Redo2, Search, ShoppingCart, Split, Timer, Truck, Undo2, Webhook } from "lucide-react";

import { cn } from "@/lib/cn";
import { DotGrid, ZoomControls, floatingPanel, focusRing, iconButton, unionBoxes, useAnnouncer, useHistory, usePanZoom, type Box, type ColorToken, type Vec } from "@/blocks/whiteboard";

/* ------------------------------------------------------------------------------------ */
/* Types and node library                                                               */
/* ------------------------------------------------------------------------------------ */

export type PortType = "order" | "boolean" | "shipment" | "purchase" | "message" | "any";
export const PORT_TYPES: Record<PortType, { label: string; color: string }> = {
  order: { label: "Order", color: "var(--chart-1)" },
  boolean: { label: "Yes / no", color: "var(--chart-3)" },
  shipment: { label: "Shipment", color: "var(--chart-2)" },
  purchase: { label: "Purchase order", color: "var(--chart-5)" },
  message: { label: "Message", color: "var(--chart-4)" },
  any: { label: "Any", color: "var(--muted-foreground)" },
};
/** Data flows when the types match, or when either side accepts anything. */
export const compatible = (out: PortType, inp: PortType) => out === inp || out === "any" || inp === "any";

export type PortDef = { id: string; label: string; type: PortType; /** Inputs only: accepts several wires. */ multi?: boolean };
export type NodeKind = {
  type: string;
  title: string;
  category: "Trigger" | "Logic" | "Inventory" | "Action";
  icon: ComponentType<{ className?: string; x?: number; y?: number; width?: number; height?: number; style?: CSSProperties }>;
  color: ColorToken;
  description: string;
  inputs: PortDef[];
  outputs: PortDef[];
};
export type GraphNode = { id: string; type: string; x: number; y: number };
export type PortRef = { node: string; port: string };
export type Wire = { id: string; from: PortRef; to: PortRef };
export type Graph = { nodes: GraphNode[]; wires: Wire[] };

export const NODE_LIBRARY: NodeKind[] = [
  { type: "new-order", title: "New order", category: "Trigger", icon: ShoppingCart, color: "chart-1", description: "Starts when a customer checks out", inputs: [], outputs: [{ id: "order", label: "Order", type: "order" }] },
  { type: "webhook", title: "Webhook", category: "Trigger", icon: Webhook, color: "chart-1", description: "Starts on an incoming HTTP request", inputs: [], outputs: [{ id: "payload", label: "Payload", type: "any" }] },
  { type: "schedule", title: "Every morning", category: "Trigger", icon: Timer, color: "chart-1", description: "Runs daily at 8:00", inputs: [], outputs: [{ id: "tick", label: "Tick", type: "any" }] },
  {
    type: "check-stock",
    title: "Check stock",
    category: "Inventory",
    icon: Boxes,
    color: "chart-2",
    description: "Looks up every line of the order in the warehouse",
    inputs: [{ id: "order", label: "Order", type: "order" }],
    outputs: [
      { id: "order", label: "Order", type: "order" },
      { id: "inStock", label: "In stock", type: "boolean" },
    ],
  },
  {
    type: "if",
    title: "If / else",
    category: "Logic",
    icon: Split,
    color: "chart-3",
    description: "Routes a value by a yes / no condition",
    inputs: [
      { id: "condition", label: "Condition", type: "boolean" },
      { id: "value", label: "Value", type: "any" },
    ],
    outputs: [
      { id: "yes", label: "Yes", type: "any" },
      { id: "no", label: "No", type: "any" },
    ],
  },
  { type: "filter", title: "Filter orders", category: "Logic", icon: Funnel, color: "chart-3", description: "Lets through orders that match a rule", inputs: [{ id: "order", label: "Order", type: "order" }], outputs: [{ id: "order", label: "Order", type: "order" }] },
  { type: "wait", title: "Wait", category: "Logic", icon: Timer, color: "chart-3", description: "Holds anything for a set time", inputs: [{ id: "in", label: "In", type: "any" }], outputs: [{ id: "out", label: "Out", type: "any" }] },
  { type: "ship", title: "Ship order", category: "Action", icon: Truck, color: "chart-2", description: "Books a courier and prints the label", inputs: [{ id: "order", label: "Order", type: "order" }], outputs: [{ id: "shipment", label: "Shipment", type: "shipment" }] },
  { type: "reorder", title: "Reorder stock", category: "Inventory", icon: PackagePlus, color: "chart-5", description: "Raises a purchase order with the supplier", inputs: [{ id: "order", label: "Order", type: "order" }], outputs: [{ id: "po", label: "Purchase order", type: "purchase" }] },
  { type: "compose", title: "Compose message", category: "Action", icon: MessageSquareText, color: "chart-4", description: "Writes a customer update from any event", inputs: [{ id: "event", label: "Event", type: "any" }], outputs: [{ id: "message", label: "Message", type: "message" }] },
  { type: "notify", title: "Notify customer", category: "Action", icon: Bell, color: "chart-4", description: "Sends a push and SMS update", inputs: [{ id: "update", label: "Update", type: "any", multi: true }], outputs: [] },
  { type: "email", title: "Send email", category: "Action", icon: Mail, color: "chart-4", description: "Emails a composed message", inputs: [{ id: "message", label: "Message", type: "message" }], outputs: [] },
];
const KIND = new Map(NODE_LIBRARY.map((k) => [k.type, k] as const));

/** The sample: New order → Check stock → (in stock?) → Ship / Reorder → Notify customer. */
export function orderAutomation(): Graph {
  return {
    nodes: [
      { id: "n-order", type: "new-order", x: 0, y: 40 },
      { id: "n-stock", type: "check-stock", x: 290, y: 20 },
      { id: "n-if", type: "if", x: 580, y: 20 },
      { id: "n-ship", type: "ship", x: 880, y: -90 },
      { id: "n-reorder", type: "reorder", x: 880, y: 140 },
      { id: "n-notify", type: "notify", x: 1170, y: 30 },
    ],
    wires: [
      { id: "w1", from: { node: "n-order", port: "order" }, to: { node: "n-stock", port: "order" } },
      { id: "w2", from: { node: "n-stock", port: "inStock" }, to: { node: "n-if", port: "condition" } },
      { id: "w3", from: { node: "n-stock", port: "order" }, to: { node: "n-if", port: "value" } },
      { id: "w4", from: { node: "n-if", port: "yes" }, to: { node: "n-ship", port: "order" } },
      { id: "w5", from: { node: "n-if", port: "no" }, to: { node: "n-reorder", port: "order" } },
      { id: "w6", from: { node: "n-ship", port: "shipment" }, to: { node: "n-notify", port: "update" } },
      { id: "w7", from: { node: "n-reorder", port: "po" }, to: { node: "n-notify", port: "update" } },
    ],
  };
}

/* ------------------------------------------------------------------------------------ */
/* Geometry                                                                             */
/* ------------------------------------------------------------------------------------ */

const W = 224;
const HEADER = 50;
const ROW = 30;
const nodeHeight = (k: NodeKind) => HEADER + Math.max(1, k.inputs.length, k.outputs.length) * ROW + 12;
function portPos(n: GraphNode, k: NodeKind, port: string, dir: "in" | "out"): Vec {
  const list = dir === "in" ? k.inputs : k.outputs;
  const i = Math.max(0, list.findIndex((p) => p.id === port));
  return { x: n.x + (dir === "in" ? 0 : W), y: n.y + HEADER + ROW * i + ROW / 2 };
}
function wirePath(a: Vec, b: Vec, curvature: number): string {
  const k = Math.max(36, Math.abs(b.x - a.x) * (curvature / 100) + (b.x < a.x ? 80 : 0));
  return `M${a.x} ${a.y}C${a.x + k} ${a.y} ${b.x - k} ${b.y} ${b.x} ${b.y}`;
}
const portDef = (g: Graph, ref: PortRef, dir: "in" | "out") => {
  const n = g.nodes.find((x) => x.id === ref.node);
  const k = n ? KIND.get(n.type) : undefined;
  return k ? (dir === "in" ? k.inputs : k.outputs).find((p) => p.id === ref.port) : undefined;
};
const nodeTitle = (g: Graph, id: string) => KIND.get(g.nodes.find((n) => n.id === id)?.type ?? "")?.title ?? "node";

/** Why a wire from `out` to `inp` is not allowed, or null if it is. */
function refusal(g: Graph, out: PortRef, inp: PortRef): string | null {
  if (out.node === inp.node) return "A node can’t feed itself";
  const a = portDef(g, out, "out");
  const b = portDef(g, inp, "in");
  if (!a || !b) return "Those ports don’t exist";
  if (!compatible(a.type, b.type)) return `${PORT_TYPES[a.type].label} can’t go into ${PORT_TYPES[b.type].label}`;
  if (g.wires.some((w) => w.from.node === out.node && w.from.port === out.port && w.to.node === inp.node && w.to.port === inp.port)) return "Already connected";
  return null;
}
function connect(g: Graph, out: PortRef, inp: PortRef): Graph {
  const multi = portDef(g, inp, "in")?.multi;
  const kept = multi ? g.wires : g.wires.filter((w) => !(w.to.node === inp.node && w.to.port === inp.port));
  return { ...g, wires: [...kept, { id: `w_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, from: out, to: inp }] };
}

/* ------------------------------------------------------------------------------------ */
/* Component                                                                            */
/* ------------------------------------------------------------------------------------ */

export type DiagramNodesProps = {
  defaultValue?: Graph;
  onChange?: (graph: Graph) => void;
  /** Speed of the data-flow dots, 0 (off) to 100. */
  flowSpeed?: number;
  /** How far wires bow out of their ports, 20–100. */
  curvature?: number;
  /** Snap dragged nodes to a 16px grid. */
  snap?: boolean;
  label?: string;
  className?: string;
};

type Link = { from: PortRef; dir: "out" | "in"; pointer: Vec; detached: boolean; moved?: boolean; hover: (PortRef & { ok: boolean; why: string | null }) | null };
type Sel = { kind: "node" | "wire"; id: string } | null;
type Palette = { at: Vec; screen: Vec; link: { from: PortRef; dir: "out" | "in" } | null };

export function DiagramNodes({ defaultValue, onChange, flowSpeed = 50, curvature = 50, snap = false, label = "Workflow editor", className }: DiagramNodesProps) {
  const reduced = useReducedMotion();
  const [graph, hist] = useHistory<Graph>(() => defaultValue ?? orderAutomation());
  const linkRef = useRef<Link | null>(null);
  const dragRef = useRef<{ id: string; start: Vec; orig: Vec; moved: boolean } | null>(null);
  const [link, setLink] = useState<Link | null>(null);
  const pz = usePanZoom({
    minZoom: 0.25,
    maxZoom: 2.5,
    onGestureStart: () => {
      if (linkRef.current || dragRef.current) hist.cancel();
      linkRef.current = null;
      dragRef.current = null;
      setLink(null);
    },
  });
  const cam = pz.camera;
  const z = cam.z;
  const inView = useInView(pz.ref, { margin: "120px" });
  const [sel, setSel] = useState<Sel>(null);
  const [pending, setPending] = useState<{ ref: PortRef; dir: "out" | "in" } | null>(null);
  const [shake, setShake] = useState<{ id: string; n: number; port?: string } | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [palette, setPalette] = useState<Palette | null>(null);
  const [liveNode, announce] = useAnnouncer();
  const shakeTimer = useRef(0);
  const shakeRaf = useRef(0);
  useEffect(
    () => () => {
      window.clearTimeout(shakeTimer.current);
      window.cancelAnimationFrame(shakeRaf.current);
    },
    [],
  );
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    onChangeRef.current?.(graph);
  }, [graph]);

  const bounds = useMemo(() => unionBoxes(graph.nodes.map((n) => ({ x: n.x, y: n.y, w: W, h: nodeHeight(KIND.get(n.type) ?? NODE_LIBRARY[0]) }))), [graph.nodes]);
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || !pz.size.w) return;
    fitted.current = true;
    pz.fitTo(bounds, pz.size.w < 640 ? 24 : 72, false, 1);
  }, [pz, pz.size.w, bounds]);

  const reject = (node: string, port: string | undefined, why: string) => {
    setFresh(null);
    // Clear first so a repeat refusal on the same node shakes again.
    setShake(null);
    window.cancelAnimationFrame(shakeRaf.current);
    shakeRaf.current = window.requestAnimationFrame(() => setShake((s) => ({ id: node, n: (s?.n ?? 0) + 1, port })));
    window.clearTimeout(shakeTimer.current);
    shakeTimer.current = window.setTimeout(() => setShake(null), 700);
    announce(why);
  };
  const tryConnect = (a: PortRef, aDir: "out" | "in", b: PortRef): boolean => {
    const out = aDir === "out" ? a : b;
    const inp = aDir === "out" ? b : a;
    const g = hist.get();
    const why = refusal(g, out, inp);
    if (why) {
      reject(b.node, b.port, why);
      return false;
    }
    hist.set(connect(g, out, inp), "silent");
    announce(`Connected ${nodeTitle(g, out.node)} to ${nodeTitle(g, inp.node)}`);
    return true;
  };

  const allPorts = (g: Graph) =>
    g.nodes.flatMap((n) => {
      const k = KIND.get(n.type);
      if (!k) return [];
      return [
        ...k.inputs.map((p) => ({ ref: { node: n.id, port: p.id }, dir: "in" as const, pos: portPos(n, k, p.id, "in"), def: p })),
        ...k.outputs.map((p) => ({ ref: { node: n.id, port: p.id }, dir: "out" as const, pos: portPos(n, k, p.id, "out"), def: p })),
      ];
    });

  /* ------------------------------- pointer ------------------------------------ */

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    setPalette(null);
    if (!pz.ref.current?.contains(document.activeElement)) pz.ref.current?.focus({ preventScroll: true });
    const el = (e.target as Element).closest<SVGElement>("[data-dn]");
    const kind = el?.dataset.dn;
    const p = pz.toWorld(e.clientX, e.clientY);
    const g = hist.get();
    if (kind === "port" && el?.dataset.node && el.dataset.port) {
      e.preventDefault();
      const ref = { node: el.dataset.node, port: el.dataset.port };
      const dir = el.dataset.dir === "in" ? "in" : "out";
      e.currentTarget.setPointerCapture(e.pointerId);
      hist.begin();
      if (dir === "in") {
        // Pull an existing wire off this input and carry it.
        const existing = [...g.wires].reverse().find((w) => w.to.node === ref.node && w.to.port === ref.port);
        if (existing) {
          hist.set({ ...g, wires: g.wires.filter((w) => w.id !== existing.id) }, "silent");
          linkRef.current = { from: existing.from, dir: "out", pointer: p, detached: true, hover: null };
          setLink(linkRef.current);
          return;
        }
      }
      linkRef.current = { from: ref, dir, pointer: p, detached: false, hover: null };
      setLink(linkRef.current);
      return;
    }
    if (kind === "wire" && el?.dataset.id) {
      setSel({ kind: "wire", id: el.dataset.id });
      return;
    }
    if (kind === "node" && el?.dataset.id) {
      const n = g.nodes.find((x) => x.id === el.dataset.id);
      if (!n) return;
      setSel({ kind: "node", id: n.id });
      e.currentTarget.setPointerCapture(e.pointerId);
      hist.begin();
      // Bring the node to the front.
      hist.set({ ...g, nodes: [...g.nodes.filter((x) => x.id !== n.id), n] }, "silent");
      dragRef.current = { id: n.id, start: p, orig: { x: n.x, y: n.y }, moved: false };
      return;
    }
    setSel(null);
    setPending(null);
    pz.startPan(e);
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = pz.toWorld(e.clientX, e.clientY);
    const l = linkRef.current;
    if (l) {
      const g = hist.get();
      const want = l.dir === "out" ? "in" : "out";
      let best: { ref: PortRef; d: number } | null = null;
      for (const port of allPorts(g)) {
        if (port.dir !== want) continue;
        const d = Math.hypot(port.pos.x - p.x, port.pos.y - p.y);
        if (d < 22 / z && (!best || d < best.d)) best = { ref: port.ref, d };
      }
      const why = best ? (l.dir === "out" ? refusal(g, l.from, best.ref) : refusal(g, best.ref, l.from)) : null;
      const moved = l.moved || Math.hypot(p.x - l.pointer.x, p.y - l.pointer.y) * z > 4;
      if (!moved) return;
      linkRef.current = { ...l, pointer: p, moved, hover: best ? { ...best.ref, ok: !why, why } : null };
      setLink(linkRef.current);
      return;
    }
    const d = dragRef.current;
    if (d) {
      let x = d.orig.x + p.x - d.start.x;
      let y = d.orig.y + p.y - d.start.y;
      if (!d.moved && Math.hypot(x - d.orig.x, y - d.orig.y) * z < 3) return;
      d.moved = true;
      if (snap) {
        x = Math.round(x / 16) * 16;
        y = Math.round(y / 16) * 16;
      }
      const g = hist.get();
      hist.set({ ...g, nodes: g.nodes.map((n) => (n.id === d.id ? { ...n, x, y } : n)) }, "silent");
    }
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const l = linkRef.current;
    linkRef.current = null;
    if (l) {
      setLink(null);
      if (!l.moved) {
        // A click or tap, not a drag: put back anything that was picked up.
        hist.cancel();
        return;
      }
      if (l.hover) {
        if (l.hover.ok && tryConnect(l.from, l.dir, { node: l.hover.node, port: l.hover.port })) hist.end();
        else {
          hist.cancel();
          if (!l.hover.ok) reject(l.hover.node, l.hover.port, l.hover.why ?? "Those ports don’t fit");
        }
        return;
      }
      if (l.detached) {
        hist.end();
        announce("Wire unplugged");
        return;
      }
      hist.cancel();
      // Dropped on empty canvas: search for a node that accepts this wire.
      const r = pz.ref.current?.getBoundingClientRect();
      if (r && Math.hypot(l.pointer.x - (portPosOf(l.from, l.dir)?.x ?? l.pointer.x), l.pointer.y - (portPosOf(l.from, l.dir)?.y ?? l.pointer.y)) * z > 24)
        setPalette({ at: l.pointer, screen: { x: e.clientX - r.left, y: e.clientY - r.top }, link: { from: l.from, dir: l.dir } });
      return;
    }
    const d = dragRef.current;
    dragRef.current = null;
    if (d) {
      if (d.moved) {
        hist.end();
        announce(`Moved ${nodeTitle(hist.get(), d.id)}`);
      } else hist.cancel();
    }
  };
  const portPosOf = (ref: PortRef, dir: "out" | "in") => {
    const n = hist.get().nodes.find((x) => x.id === ref.node);
    const k = n ? KIND.get(n.type) : undefined;
    return n && k ? portPos(n, k, ref.port, dir) : null;
  };

  /* ------------------------------- actions ------------------------------------ */

  const addNode = (k: NodeKind, at: Vec, linkFrom: Palette["link"]) => {
    const g = hist.get();
    const n: GraphNode = { id: `n_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, type: k.type, x: Math.round(at.x - (linkFrom?.dir === "in" ? W : 0) - (linkFrom ? 0 : W / 2)), y: Math.round(at.y - (linkFrom ? HEADER + ROW / 2 : nodeHeight(k) / 2)) };
    let next: Graph = { ...g, nodes: [...g.nodes, n] };
    let msg = `Added ${k.title}`;
    if (linkFrom) {
      const want = linkFrom.dir === "out" ? k.inputs : k.outputs;
      const srcType = portDef(g, linkFrom.from, linkFrom.dir)?.type ?? "any";
      const port = want.find((p) => (linkFrom.dir === "out" ? compatible(srcType, p.type) : compatible(p.type, srcType)));
      if (port) {
        next = linkFrom.dir === "out" ? connect(next, linkFrom.from, { node: n.id, port: port.id }) : connect(next, { node: n.id, port: port.id }, linkFrom.from);
        msg += `, connected to ${nodeTitle(g, linkFrom.from.node)}`;
      }
    }
    hist.set(next, "record");
    setFresh(n.id);
    setSel({ kind: "node", id: n.id });
    announce(msg);
    window.requestAnimationFrame(() => (pz.ref.current?.querySelector<SVGGElement>(`[data-dn="node"][data-id="${n.id}"]`) ?? pz.ref.current)?.focus({ preventScroll: true }));
  };
  const removeSelection = () => {
    const g = hist.get();
    if (!sel) return;
    if (sel.kind === "wire") {
      hist.set({ ...g, wires: g.wires.filter((w) => w.id !== sel.id) }, "record");
      announce("Wire removed");
    } else {
      hist.set({ nodes: g.nodes.filter((n) => n.id !== sel.id), wires: g.wires.filter((w) => w.from.node !== sel.id && w.to.node !== sel.id) }, "record");
      announce(`Removed ${nodeTitle(g, sel.id)}`);
    }
    setSel(null);
    pz.ref.current?.focus({ preventScroll: true });
  };
  const openPalette = (at?: Vec, screen?: Vec) => {
    const c = pz.cam.current;
    const center = { x: (pz.size.w / 2 - c.x) / c.z, y: (pz.size.h / 2 - c.y) / c.z };
    setPalette({ at: at ?? center, screen: screen ?? { x: pz.size.w / 2, y: Math.max(80, pz.size.h / 2 - 140) }, link: null });
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "z") {
      e.preventDefault();
      const ok = e.shiftKey ? hist.redo() : hist.undo();
      announce(ok ? (e.shiftKey ? "Redone" : "Undone") : "Nothing to " + (e.shiftKey ? "redo" : "undo"));
      return;
    }
    if (mod || e.altKey) return;
    if (t.tagName === "BUTTON") return;
    if (e.key === "/") {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === "Escape") {
      if (pending) setPending(null);
      else setSel(null);
      return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && sel) {
      e.preventDefault();
      removeSelection();
      return;
    }
    if (e.key.startsWith("Arrow") && sel?.kind === "node" && t.dataset.dn === "node") {
      e.preventDefault();
      const step = e.shiftKey ? 48 : 8;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
      const g = hist.get();
      hist.set({ ...g, nodes: g.nodes.map((n) => (n.id === sel.id ? { ...n, x: n.x + dx, y: n.y + dy } : n)) }, "record", "nudge");
    }
  };
  /** Keyboard wiring: Enter on one port picks it, Enter on another connects. */
  const onPortKey = (e: ReactKeyboardEvent<SVGGElement>, ref: PortRef, dir: "out" | "in") => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    if (!pending) {
      setPending({ ref, dir });
      const def = portDef(hist.get(), ref, dir);
      announce(`Picked ${dir === "out" ? "output" : "input"} ${def?.label ?? ""} of ${nodeTitle(hist.get(), ref.node)}. Press Enter on ${dir === "out" ? "an input" : "an output"} to connect, Escape to cancel.`);
      return;
    }
    if (pending.dir === dir) {
      setPending({ ref, dir });
      return;
    }
    hist.begin();
    if (tryConnect(pending.ref, pending.dir, ref)) hist.end();
    else hist.cancel();
    setPending(null);
  };

  /* -------------------------------- render ------------------------------------ */

  const running = flowSpeed > 0 && !reduced && inView;
  const dash = 16;
  const duration = 1.9 - (flowSpeed / 100) * 1.6;
  const linkFromPos = link ? portPosOf(link.from, link.dir) : null;
  const linkType = link ? (portDef(graph, link.from, link.dir)?.type ?? "any") : null;
  const wiresDrawn = graph.wires
    .map((w) => {
      const a = portPosOf(w.from, "out");
      const b = portPosOf(w.to, "in");
      if (!a || !b) return null;
      const outT = portDef(graph, w.from, "out")?.type ?? "any";
      const inT = portDef(graph, w.to, "in")?.type ?? "any";
      return { w, d: wirePath(a, b, curvature), color: PORT_TYPES[outT === "any" ? inT : outT].color };
    })
    .filter((x): x is { w: Wire; d: string; color: string } => !!x);
  const connected = new Set(graph.wires.flatMap((w) => [`${w.from.node}:${w.from.port}:out`, `${w.to.node}:${w.to.port}:in`]));

  return (
    <div
      ref={pz.ref}
      tabIndex={-1}
      role="application"
      aria-roledescription="node editor"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn("relative isolate size-full min-h-0 touch-none select-none overflow-hidden bg-background outline-none", className)}
      style={{ cursor: pz.panning ? "grabbing" : link ? "crosshair" : "default" }}
    >
      <svg
        className="absolute inset-0 block size-full"
        style={{ direction: "ltr" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          if (linkRef.current || dragRef.current) hist.cancel();
          linkRef.current = null;
          dragRef.current = null;
          setLink(null);
        }}
        onDoubleClick={(e) => {
          if ((e.target as Element).closest("[data-dn]")) return;
          const r = pz.ref.current?.getBoundingClientRect();
          if (r) openPalette(pz.toWorld(e.clientX, e.clientY), { x: e.clientX - r.left, y: e.clientY - r.top });
        }}
      >
        <DotGrid camera={cam} gap={16} />
        <g transform={`translate(${cam.x} ${cam.y}) scale(${z})`}>
          {/* Wires under the nodes. */}
          <g fill="none" strokeLinecap="round">
            {wiresDrawn.map(({ w, d, color }) => {
              const on = sel?.kind === "wire" && sel.id === w.id;
              const g = graph;
              return (
                <g
                  key={w.id}
                  data-dn="wire"
                  data-id={w.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`Wire from ${nodeTitle(g, w.from.node)} ${portDef(g, w.from, "out")?.label ?? ""} to ${nodeTitle(g, w.to.node)} ${portDef(g, w.to, "in")?.label ?? ""}`}
                  aria-pressed={on}
                  onFocus={() => setSel({ kind: "wire", id: w.id })}
                  className="cursor-pointer outline-none"
                >
                  <path d={d} stroke="transparent" strokeWidth={16} />
                  {on && <path d={d} strokeWidth={9} style={{ stroke: "color-mix(in oklch, var(--ring) 35%, transparent)" }} />}
                  <path d={d} strokeWidth={2.5} style={{ stroke: color }} />
                  {flowSpeed > 0 && (
                    <motion.path
                      key={running ? `run-${duration.toFixed(2)}` : "still"}
                      d={d}
                      strokeWidth={5.5}
                      strokeDasharray={`0 ${dash}`}
                      style={{ stroke: color }}
                      initial={false}
                      animate={running ? { strokeDashoffset: [0, -dash] } : { strokeDashoffset: 0 }}
                      transition={running ? { duration, ease: "linear", repeat: Infinity } : { duration: 0 }}
                      pointerEvents="none"
                    />
                  )}
                </g>
              );
            })}
            {link && linkFromPos && (
              <path
                d={link.dir === "out" ? wirePath(linkFromPos, link.pointer, curvature) : wirePath(link.pointer, linkFromPos, curvature)}
                strokeWidth={2.5}
                strokeDasharray={link.hover?.ok ? undefined : "6 5"}
                pointerEvents="none"
                style={{ stroke: link.hover && !link.hover.ok ? "var(--destructive)" : PORT_TYPES[linkType ?? "any"].color }}
              />
            )}
          </g>

          {/* Nodes */}
          {graph.nodes.map((n) => {
            const k = KIND.get(n.type);
            if (!k) return null;
            const h = nodeHeight(k);
            const on = sel?.kind === "node" && sel.id === n.id;
            const Icon = k.icon;
            const color = `var(--${k.color})`;
            const shaking = shake?.id === n.id;
            const rows = Math.max(k.inputs.length, k.outputs.length);
            return (
              <g key={n.id} transform={`translate(${n.x} ${n.y})`}>
                <motion.g
                  initial={fresh === n.id && !reduced ? { scale: 0.85, opacity: 0 } : false}
                  animate={shaking && !reduced ? { x: [0, -8, 8, -6, 6, -3, 0], scale: 1, opacity: 1 } : { x: 0, scale: 1, opacity: 1 }}
                  transition={shaking && !reduced ? { duration: 0.42, ease: "easeInOut" } : { type: "spring", stiffness: 480, damping: 30 }}
                  data-shake={shaking ? shake.n : undefined}
                  style={{ transformBox: "fill-box", transformOrigin: "center" }}
                >
                  <g
                    data-dn="node"
                    data-id={n.id}
                    tabIndex={0}
                    role="group"
                    aria-roledescription="node"
                    aria-label={`${k.title}. ${k.inputs.length} input${k.inputs.length === 1 ? "" : "s"}, ${k.outputs.length} output${k.outputs.length === 1 ? "" : "s"}.`}
                    onFocus={() => setSel({ kind: "node", id: n.id })}
                    className="cursor-grab outline-none active:cursor-grabbing"
                  >
                    <rect y={3} width={W} height={h} rx={14} style={{ fill: "color-mix(in oklch, var(--foreground) 7%, transparent)" }} />
                    <rect width={W} height={h} rx={14} strokeWidth={on ? 2 : 1} style={{ fill: "var(--card)", stroke: on ? "var(--ring)" : "var(--border)" }} />
                    <path d={`M0 14a14 14 0 0 1 14-14h${W - 28}a14 14 0 0 1 14 14v${HEADER - 14}H0Z`} style={{ fill: `color-mix(in oklch, ${color} 9%, var(--card))` }} />
                    <line x1={0} x2={W} y1={HEADER} y2={HEADER} style={{ stroke: "var(--border)" }} />
                    <rect x={12} y={11} width={28} height={28} rx={8} style={{ fill: `color-mix(in oklch, ${color} 22%, var(--card))` }} />
                    <Icon x={18} y={17} width={16} height={16} style={{ color }} />
                    <text x={50} y={22} dominantBaseline="central" style={{ fill: "var(--foreground)", fontSize: 13.5, fontWeight: 600 }}>
                      {k.title}
                    </text>
                    <text x={50} y={38} dominantBaseline="central" style={{ fill: "var(--muted-foreground)", fontSize: 10.5, fontWeight: 500, letterSpacing: 0.3 }}>
                      {k.category.toUpperCase()}
                    </text>
                    {rows === 0 && (
                      <text x={W / 2} y={HEADER + ROW / 2} textAnchor="middle" dominantBaseline="central" style={{ fill: "var(--muted-foreground)", fontSize: 11.5 }}>
                        No ports
                      </text>
                    )}
                  </g>
                  {(["in", "out"] as const).flatMap((dir) =>
                    (dir === "in" ? k.inputs : k.outputs).map((p, i) => {
                      const ref = { node: n.id, port: p.id };
                      const pos = { x: dir === "in" ? 0 : W, y: HEADER + ROW * i + ROW / 2 };
                      const type = PORT_TYPES[p.type];
                      const isConnected = connected.has(`${n.id}:${p.id}:${dir}`);
                      const hovering = link?.hover && link.hover.node === n.id && link.hover.port === p.id && (link.dir === "out") === (dir === "in");
                      const candidate = link ? (link.dir === "out" ? dir === "in" && !refusal(graph, link.from, ref) : dir === "out" && !refusal(graph, ref, link.from)) : true;
                      const dim = link && !candidate && !(link.from.node === n.id && link.from.port === p.id);
                      const bad = (shaking && shake?.port === p.id) || (hovering && !link?.hover?.ok);
                      const picked = pending && pending.ref.node === n.id && pending.ref.port === p.id && pending.dir === dir;
                      return (
                        <g key={`${dir}-${p.id}`}>
                          <text x={dir === "in" ? 16 : W - 16} y={pos.y} textAnchor={dir === "in" ? "start" : "end"} dominantBaseline="central" pointerEvents="none" style={{ fill: "var(--foreground)", fontSize: 12, fontWeight: 500, opacity: dim ? 0.35 : 0.85 }}>
                            {p.label}
                            {p.multi ? " ⋯" : ""}
                          </text>
                          <g
                            data-dn="port"
                            data-node={n.id}
                            data-port={p.id}
                            data-dir={dir}
                            transform={`translate(${pos.x} ${pos.y})`}
                            tabIndex={0}
                            role="button"
                            aria-label={`${dir === "in" ? "Input" : "Output"} ${p.label}, type ${type.label}, on ${k.title}${isConnected ? ", connected" : ""}`}
                            aria-pressed={picked || undefined}
                            onKeyDown={(e) => onPortKey(e, ref, dir)}
                            className="cursor-crosshair outline-none [&:focus-visible>circle:nth-of-type(2)]:stroke-[3.5]"
                          >
                            <title>{type.label}</title>
                            <circle r={13} fill="transparent" />
                            <motion.circle
                              initial={false}
                              animate={{ r: hovering || picked ? 8 : link && candidate ? 7 : 5.5, opacity: dim ? 0.3 : 1 }}
                              transition={{ type: "spring", stiffness: 600, damping: 28 }}
                              strokeWidth={2}
                              style={{ fill: isConnected || hovering || picked ? (bad ? "var(--destructive)" : type.color) : "var(--card)", stroke: bad ? "var(--destructive)" : type.color }}
                            />
                            {link && candidate && !dim && running && (
                              <motion.circle r={7} fill="none" strokeWidth={1.5} style={{ stroke: type.color }} initial={{ opacity: 0.7, scale: 1 }} animate={{ opacity: 0, scale: 2 }} transition={{ duration: 1, repeat: Infinity }} />
                            )}
                          </g>
                        </g>
                      );
                    }),
                  )}
                </motion.g>
              </g>
            );
          })}
        </g>
      </svg>

      {/* Toolbar */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start gap-2">
        <div role="toolbar" aria-label="Editor" className={cn("pointer-events-auto flex items-center p-1", floatingPanel)}>
          <button type="button" className={cn(iconButton, "w-auto gap-1.5 px-3 text-sm font-medium")} aria-keyshortcuts="/" title="Add node (/)" onClick={() => openPalette()}>
            <Plus className="size-4" />
            Add node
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
        <ZoomControls className="pointer-events-auto" zoom={z} onZoomIn={() => pz.zoomStep(1)} onZoomOut={() => pz.zoomStep(-1)} onReset={() => pz.zoomTo(1)} onFit={() => pz.fitTo(bounds, 72, true, 1)} />
        <div className="hidden min-w-0 flex-1 flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground md:flex" aria-label="Port types">
          {(Object.keys(PORT_TYPES) as PortType[]).map((t) => (
            <span key={t} className="flex items-center gap-1.5 rounded-full bg-background/80 px-2 py-1 backdrop-blur">
              <span className="size-2.5 rounded-full" style={{ background: PORT_TYPES[t].color }} />
              {PORT_TYPES[t].label}
            </span>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {palette && (
          <NodeSearch
            key="palette"
            at={palette.screen}
            box={{ x: 0, y: 0, w: pz.size.w, h: pz.size.h }}
            filter={
              palette.link
                ? (k) => {
                    const src = portDef(graph, palette.link!.from, palette.link!.dir)?.type ?? "any";
                    return palette.link!.dir === "out" ? k.inputs.some((p) => compatible(src, p.type)) : k.outputs.some((p) => compatible(p.type, src));
                  }
                : undefined
            }
            onPick={(k) => {
              const p = palette;
              setPalette(null);
              addNode(k, p.at, p.link);
            }}
            onClose={() => {
              setPalette(null);
              pz.ref.current?.focus({ preventScroll: true });
            }}
          />
        )}
      </AnimatePresence>
      {liveNode}
    </div>
  );
}

/* ------------------------------------------------------------------------------------ */
/* Node search                                                                          */
/* ------------------------------------------------------------------------------------ */

function NodeSearch({ at, box, filter, onPick, onClose }: { at: Vec; box: Box; filter?: (k: NodeKind) => boolean; onPick: (k: NodeKind) => void; onClose: () => void }) {
  const id = useId();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const results = NODE_LIBRARY.filter((k) => (!filter || filter(k)) && words.every((w) => `${k.title} ${k.category} ${k.description} ${[...k.inputs, ...k.outputs].map((p) => PORT_TYPES[p.type].label).join(" ")}`.toLowerCase().includes(w)));
  const cur = Math.min(active, Math.max(0, results.length - 1));
  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    const down = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener("pointerdown", down, true);
    return () => window.removeEventListener("pointerdown", down, true);
  }, [onClose]);
  useEffect(() => {
    ref.current?.querySelector(`#${CSS.escape(`${id}-${cur}`)}`)?.scrollIntoView({ block: "nearest" });
  }, [cur, id]);
  const width = 288;
  const left = Math.min(Math.max(8, at.x - width / 2), Math.max(8, box.w - width - 8));
  const top = Math.min(Math.max(8, at.y), Math.max(8, box.h - 320));
  let lastCat = "";
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.96, y: -6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
      transition={{ type: "spring", stiffness: 560, damping: 36 }}
      className={cn("absolute z-30 flex max-h-[min(20rem,calc(100%-1rem))] flex-col overflow-hidden", floatingPanel)}
      style={{ left, top, width }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <label className="flex items-center gap-2 border-b px-3">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          ref={input}
          role="combobox"
          aria-expanded
          aria-controls={`${id}-list`}
          aria-activedescendant={results.length ? `${id}-${cur}` : undefined}
          aria-label={filter ? "Search nodes that accept this wire" : "Search nodes"}
          placeholder={filter ? "Nodes that accept this wire…" : "Search nodes…"}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setActive((a) => Math.min(results.length - 1, a + 1));
            else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
            else if (e.key === "Enter" && results[cur]) onPick(results[cur]);
            else if (e.key === "Escape") onClose();
            else return;
            e.preventDefault();
          }}
          className={cn("h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground", focusRing)}
        />
      </label>
      <div id={`${id}-list`} role="listbox" aria-label="Nodes" className="overflow-y-auto p-1">
        {results.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted-foreground">No node matches “{q}”.</p>}
        {results.map((k, i) => {
          const Icon = k.icon;
          const head = k.category !== lastCat;
          lastCat = k.category;
          return (
            <div key={k.type}>
              {head && <p className="px-2 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground" aria-hidden>{k.category}</p>}
              <div
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === cur}
                onPointerEnter={() => setActive(i)}
                onClick={() => onPick(k)}
                className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2", i === cur && "bg-muted")}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `color-mix(in oklch, var(--${k.color}) 20%, var(--card))`, color: `var(--${k.color})` }}>
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{k.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{k.description}</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
