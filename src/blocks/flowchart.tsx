// Flowchart: a flowchart editor built on the whiteboard engine. A palette of the classic
// shapes (start/end pill, process, decision, input/output, document, database) draws by
// click or drag. Hover a step and drag one of its + handles into empty space to add the
// next step in that direction, already connected (a plain click on a + does the same at
// a tidy distance); drop it on another step to connect the two. Arrows are elbow routes
// that steer around shapes and stay attached as steps move. "Auto layout" (Shift+L)
// arranges the whole graph top-down with a layered layout: cycles are broken, steps are
// given layers by longest path, ordered to reduce crossings and centred over their
// parents, and the chart glides into place. Everything else is the whiteboard: undo,
// copy/paste, labels on arrows (double-click), style panel, minimap, export.
// Accessibility as in the whiteboard: a real toolbar, focusable labelled shapes, keyboard
// nudge/delete/edit, announced changes. The layout animation is skipped with reduced motion.

import { useEffect, useRef, type ComponentType, type Ref } from "react";
import { Hand, MousePointer2, MoveUpRight, Type, Workflow } from "lucide-react";

import { cn } from "@/lib/cn";
import {
  Whiteboard,
  boxesOverlap,
  createConnector,
  createShape,
  iconButton,
  inflate,
  shapeBounds,
  type ConnectToEmptyArgs,
  type ConnectToEmptyResult,
  type Doc,
  type Route,
  type ShapeKind,
  type ShapeStyle,
  type Side,
  type ToolSpec,
  type Vec,
  type WhiteboardApi,
} from "@/blocks/whiteboard";

export type FlowchartProps = {
  defaultValue?: Doc;
  onChange?: (doc: Doc) => void;
  /** Route for every arrow; changing it re-routes the chart. */
  route?: Route;
  /** Space between steps used by auto layout, in px. Changing it re-runs the layout. */
  spacing?: number;
  sketchy?: boolean;
  showMinimap?: boolean;
  gridSnap?: boolean;
  className?: string;
  ref?: Ref<WhiteboardApi>;
};

/* ------------------------------------------------------------------------------------ */
/* Palette                                                                              */
/* ------------------------------------------------------------------------------------ */

const outline = (d: string): ComponentType<{ className?: string }> =>
  function PaletteIcon({ className }: { className?: string }) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
        <path d={d} />
      </svg>
    );
  };
const TerminatorIcon = outline("M8 6.5h8a5.5 5.5 0 0 1 0 11H8a5.5 5.5 0 0 1 0-11Z");
const ProcessIcon = outline("M3.5 6.5h17v11h-17Z");
const DecisionIcon = outline("M12 3.5 20.5 12 12 20.5 3.5 12Z");
const IoIcon = outline("M7.5 6.5h13l-4 11h-13Z");
const DocumentIcon = outline("M4.5 4.5h15V17c-2.5-1.6-4.8 2.4-7.5.8S7 16.4 4.5 17.6Z");
const DatabaseIcon = outline("M4.5 6.5c0-1.7 3.4-3 7.5-3s7.5 1.3 7.5 3v11c0 1.7-3.4 3-7.5 3s-7.5-1.3-7.5-3Zm0 0c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3");

const STEP: Record<string, { size: { w: number; h: number }; style: Partial<ShapeStyle> }> = {
  terminator: { size: { w: 168, h: 56 }, style: { fill: "chart-2", stroke: "chart-2" } },
  rect: { size: { w: 176, h: 72 }, style: { fill: "chart-1", stroke: "chart-1", round: true } },
  diamond: { size: { w: 156, h: 112 }, style: { fill: "chart-3", stroke: "chart-3" } },
  parallelogram: { size: { w: 184, h: 68 }, style: { fill: "chart-4", stroke: "chart-4" } },
  document: { size: { w: 172, h: 80 }, style: { fill: "muted", stroke: "muted" } },
  cylinder: { size: { w: 150, h: 96 }, style: { fill: "chart-5", stroke: "chart-5" } },
};
const BASE: Partial<ShapeStyle> = { strokeWidth: 1.5, fontSize: 15 };
const stepStyle = (kind: ShapeKind): Partial<ShapeStyle> => ({ ...BASE, ...(STEP[kind]?.style ?? STEP.rect.style) });

const spec = (kind: ShapeKind, label: string, key: string, icon: ComponentType<{ className?: string }>): ToolSpec => ({ id: "shape", kind, label, key, icon, size: STEP[kind].size, style: stepStyle(kind) });

export const FLOWCHART_TOOLS: ToolSpec[] = [
  { id: "select", label: "Select", key: "v", icon: MousePointer2 },
  { id: "hand", label: "Hand", key: "h", icon: Hand },
  spec("terminator", "Start / end", "1", TerminatorIcon),
  spec("rect", "Process", "2", ProcessIcon),
  spec("diamond", "Decision", "3", DecisionIcon),
  spec("parallelogram", "Input / output", "4", IoIcon),
  spec("document", "Document", "5", DocumentIcon),
  spec("cylinder", "Database", "6", DatabaseIcon),
  { id: "arrow", label: "Arrow", key: "a", icon: MoveUpRight },
  { id: "text", label: "Text", key: "t", icon: Type },
];

/* ------------------------------------------------------------------------------------ */
/* Layered layout                                                                       */
/* ------------------------------------------------------------------------------------ */

const avg = (ns: number[]) => ns.reduce((a, b) => a + b, 0) / ns.length;

/**
 * Top-down layered layout (a small Sugiyama). Free text, ink, stickies and locked shapes
 * stay where they are. Cycles are broken by dropping DFS back edges; each step gets the
 * layer of its longest path from a start; layers are reordered by barycentre sweeps to
 * cut crossings; then each step is centred over its neighbours with a minimum gap.
 * Connector sides are cleared so routes pick the facing sides afresh.
 */
export function layeredLayout(doc: Doc, { gapX = 56, gapY = 64 }: { gapX?: number; gapY?: number } = {}): Doc {
  const nodes = doc.shapes.filter((s) => s.kind !== "text" && s.kind !== "draw" && s.kind !== "sticky" && !s.locked);
  if (!nodes.length) return doc;
  const byId = new Map(nodes.map((n) => [n.id, n] as const));
  const out = new Map(nodes.map((n) => [n.id, [] as string[]] as const));
  const indeg = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  for (const c of doc.connectors) {
    const a = c.from.shape;
    const b = c.to.shape;
    if (!a || !b || a === b || !byId.has(a) || !byId.has(b)) continue;
    out.get(a)?.push(b);
    indeg.set(b, (indeg.get(b) ?? 0) + 1);
  }

  // 1. Break cycles: DFS from starts in reading order; edges to a node on the stack are dropped.
  const starts = [...nodes].sort((a, b) => Number((indeg.get(a.id) ?? 0) > 0) - Number((indeg.get(b.id) ?? 0) > 0) || a.y - b.y || a.x - b.x);
  const state = new Map<string, 1 | 2>();
  const dagOut = new Map(nodes.map((n) => [n.id, [] as string[]] as const));
  const dagIn = new Map(nodes.map((n) => [n.id, [] as string[]] as const));
  for (const root of starts) {
    if (state.has(root.id)) continue;
    // Iterative DFS so a long chain cannot overflow the stack.
    const stack: { id: string; i: number }[] = [{ id: root.id, i: 0 }];
    state.set(root.id, 1);
    while (stack.length) {
      const top = stack[stack.length - 1];
      const next = out.get(top.id)?.[top.i];
      if (next === undefined) {
        state.set(top.id, 2);
        stack.pop();
        continue;
      }
      top.i += 1;
      const st = state.get(next);
      if (st === 1) continue; // back edge
      dagOut.get(top.id)?.push(next);
      dagIn.get(next)?.push(top.id);
      if (!st) {
        state.set(next, 1);
        stack.push({ id: next, i: 0 });
      }
    }
  }

  // 2. Longest-path layers (Kahn's order over the acyclic edges).
  const remaining = new Map(nodes.map((n) => [n.id, dagIn.get(n.id)?.length ?? 0] as const));
  const layerOf = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  const queue = nodes.filter((n) => !remaining.get(n.id)).map((n) => n.id);
  while (queue.length) {
    const u = queue.shift() as string;
    for (const v of dagOut.get(u) ?? []) {
      layerOf.set(v, Math.max(layerOf.get(v) ?? 0, (layerOf.get(u) ?? 0) + 1));
      const r = (remaining.get(v) ?? 1) - 1;
      remaining.set(v, r);
      if (r === 0) queue.push(v);
    }
  }
  const depth = Math.max(...layerOf.values()) + 1;
  const layers: string[][] = Array.from({ length: depth }, () => []);
  for (const n of [...nodes].sort((a, b) => a.x - b.x)) layers[layerOf.get(n.id) ?? 0].push(n.id);

  // 3. Barycentre sweeps to reduce crossings; steps without neighbours keep their slot.
  for (let it = 0; it < 8; it++) {
    const down = it % 2 === 0;
    const seq = down ? layers.map((_, i) => i).slice(1) : layers.map((_, i) => i).slice(0, -1).reverse();
    for (const li of seq) {
      const ref = layers[down ? li - 1 : li + 1];
      const pos = new Map(ref.map((id, i) => [id, i] as const));
      const keyed = layers[li].map((id, i) => {
        const ns = ((down ? dagIn : dagOut).get(id) ?? []).filter((n) => pos.has(n));
        return { id, key: ns.length ? avg(ns.map((n) => (pos.get(n) ?? 0) * (layers[li].length / Math.max(1, ref.length)))) : i };
      });
      keyed.sort((a, b) => a.key - b.key);
      layers[li] = keyed.map((k) => k.id);
    }
  }

  // 4. Coordinates: rows top to bottom, each step centred over its neighbours.
  const cx = new Map<string, number>();
  for (const row of layers) {
    const total = row.reduce((s, id) => s + (byId.get(id)?.w ?? 0), 0) + gapX * (row.length - 1);
    let x = -total / 2;
    for (const id of row) {
      const w = byId.get(id)?.w ?? 0;
      cx.set(id, x + w / 2);
      x += w + gapX;
    }
  }
  const place = (li: number, neighbours: Map<string, string[]>) => {
    const row = layers[li];
    const desired = row.map((id) => {
      const ns = (neighbours.get(id) ?? []).filter((n) => cx.has(n));
      return ns.length ? avg(ns.map((n) => cx.get(n) ?? 0)) : (cx.get(id) ?? 0);
    });
    const xs: number[] = [];
    let right = -Infinity;
    row.forEach((id, i) => {
      const w = byId.get(id)?.w ?? 0;
      const left = Math.max(desired[i] - w / 2, right + gapX);
      xs.push(left + w / 2);
      right = left + w;
    });
    const shift = avg(desired.map((d, i) => d - xs[i]));
    row.forEach((id, i) => cx.set(id, xs[i] + shift));
  };
  for (let li = 1; li < depth; li++) place(li, dagIn);
  for (let li = depth - 2; li >= 0; li--) place(li, dagOut);
  for (let li = 1; li < depth; li++) place(li, dagIn);

  const rowH = layers.map((row) => Math.max(...row.map((id) => byId.get(id)?.h ?? 0)));
  const top: number[] = [];
  rowH.reduce((y, h, i) => ((top[i] = y), y + h + gapY), 0);

  // Keep the chart roughly where it was on the board.
  const oldC = avg(nodes.map((n) => n.x + n.w / 2));
  const newC = avg(nodes.map((n) => cx.get(n.id) ?? 0));
  const oldTop = Math.min(...nodes.map((n) => n.y));
  const moved = new Map(
    nodes.map((n) => {
      const li = layerOf.get(n.id) ?? 0;
      const centre = Math.round((cx.get(n.id) ?? 0) - newC + oldC);
      return [n.id, { ...n, rotation: 0, x: centre - n.w / 2, y: Math.round(oldTop + top[li] + (rowH[li] - n.h) / 2) }] as const;
    }),
  );
  return {
    ...doc,
    shapes: doc.shapes.map((s) => moved.get(s.id) ?? s),
    connectors: doc.connectors.map((c) => {
      const a = c.from.shape;
      const b = c.to.shape;
      if (!a || !b || !moved.has(a) || !moved.has(b)) return c;
      // Loops back up the chart leave and enter by the outer side, so they don't land on a forward arrow.
      const back = (layerOf.get(b) ?? 0) < (layerOf.get(a) ?? 0);
      const side: Side | undefined = back ? ((cx.get(a) ?? 0) >= (cx.get(b) ?? 0) ? "right" : "left") : undefined;
      return { ...c, from: { ...c.from, side }, to: { ...c.to, side } };
    }),
  };
}

/* ------------------------------------------------------------------------------------ */
/* Sample                                                                               */
/* ------------------------------------------------------------------------------------ */

/** "Order fulfilment": payment check, stock check with a reorder loop, and two endings. */
export function orderFulfilmentFlow(route: Route = "elbow"): Doc {
  const step = (id: string, kind: ShapeKind, text: string) => createShape(kind, { x: 0, y: 0, ...STEP[kind].size }, { id, text, style: stepStyle(kind) });
  const link = (id: string, a: string, b: string, label = "") => createConnector({ shape: a, x: 0, y: 0 }, { shape: b, x: 0, y: 0 }, { id, route, label, style: { strokeWidth: 1.5, fontSize: 15, stroke: "muted" } });
  const shapes = [
    step("start", "terminator", "Order received"),
    step("pay", "rect", "Validate payment"),
    step("payOk", "diamond", "Payment OK?"),
    step("fail", "document", "Email payment failure"),
    step("cancel", "terminator", "Order cancelled"),
    step("stock", "cylinder", "Check inventory"),
    step("inStock", "diamond", "In stock?"),
    step("reorder", "rect", "Reorder from supplier"),
    step("pack", "rect", "Pick & pack"),
    step("label", "parallelogram", "Print shipping label"),
    step("done", "terminator", "Order shipped"),
  ];
  // Rough reading order so the layout keeps "yes" to the left of "no".
  shapes.forEach((s, i) => {
    s.x = ["fail", "cancel", "reorder"].includes(s.id) ? 400 : 0;
    s.y = i * 10;
  });
  return layeredLayout(
    {
      version: 1,
      shapes,
      connectors: [
        link("e1", "start", "pay"),
        link("e2", "pay", "payOk"),
        link("e3", "payOk", "stock", "Yes"),
        link("e4", "payOk", "fail", "No"),
        link("e5", "fail", "cancel"),
        link("e6", "stock", "inStock"),
        link("e7", "inStock", "pack", "Yes"),
        link("e8", "inStock", "reorder", "No"),
        link("e9", "reorder", "stock", "Restocked"),
        link("e10", "pack", "label"),
        link("e11", "label", "done"),
      ],
    },
    { gapX: 64, gapY: 56 },
  );
}

/* ------------------------------------------------------------------------------------ */
/* Component                                                                            */
/* ------------------------------------------------------------------------------------ */

const SIDE_VEC: Record<Side, Vec> = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };

export function Flowchart({ defaultValue, onChange, route = "elbow", spacing = 60, sketchy = false, showMinimap = true, gridSnap = false, className, ref }: FlowchartProps) {
  const api = useRef<WhiteboardApi | null>(null);
  const initial = useRef<Doc | null>(null);
  if (!initial.current) initial.current = defaultValue ?? orderFulfilmentFlow(route);
  const live = useRef({ route, spacing });
  live.current = { route, spacing };

  const setApi = (a: WhiteboardApi | null) => {
    api.current = a;
    if (typeof ref === "function") ref(a);
    else if (ref) ref.current = a;
  };

  const layout = (announce = "Laid out top-down") =>
    api.current?.update((d) => layeredLayout(d, { gapX: live.current.spacing, gapY: live.current.spacing * 0.95 }), { animate: true, fit: true, announce });

  // Prop changes after mount re-route or re-layout the chart (as undoable steps).
  const seen = useRef({ route, spacing });
  useEffect(() => {
    if (seen.current.route === route) return;
    seen.current.route = route;
    api.current?.update((d) => ({ ...d, connectors: d.connectors.map((c) => ({ ...c, route })) }), { announce: `Arrows ${route}` });
  }, [route]);
  useEffect(() => {
    if (seen.current.spacing === spacing) return;
    seen.current.spacing = spacing;
    layout("Spacing changed");
  }, [spacing]);

  /** + handle: a new step in that direction (or where the wire was dropped), connected and ready to type. */
  const addStep = ({ doc, from, side, point }: ConnectToEmptyArgs): ConnectToEmptyResult => {
    const kind: ShapeKind = from.kind === "terminator" || from.kind === "diamond" || from.kind === "text" || from.kind === "sticky" || from.kind === "draw" ? "rect" : from.kind;
    const size = STEP[kind]?.size ?? STEP.rect.size;
    const gap = live.current.spacing;
    const d = SIDE_VEC[side];
    const fc = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
    const c = point ?? { x: fc.x + d.x * (from.w / 2 + gap + size.w / 2), y: fc.y + d.y * (from.h / 2 + gap + size.h / 2) };
    // A click on + slides along until the new step has room.
    if (!point) {
      for (let i = 0; i < 16; i++) {
        const box = inflate({ x: c.x - size.w / 2, y: c.y - size.h / 2, ...size }, 14);
        if (!doc.shapes.some((s) => boxesOverlap(shapeBounds(s), box))) break;
        if (d.x) c.y += size.h + 28;
        else c.x += size.w + 28;
      }
    }
    const s = createShape(kind, { x: c.x - size.w / 2, y: c.y - size.h / 2, ...size }, { style: stepStyle(kind) });
    const conn = createConnector({ shape: from.id, side, x: 0, y: 0 }, { shape: s.id, x: 0, y: 0 }, { route: live.current.route, style: { strokeWidth: 1.5, fontSize: 15, stroke: "muted" } });
    return { doc: { ...doc, shapes: [...doc.shapes, s], connectors: [...doc.connectors, conn] }, select: [s.id], edit: s.id };
  };

  return (
    <div
      className={cn("size-full min-h-0", className)}
      onKeyDown={(e) => {
        const t = e.target as HTMLElement;
        if (e.shiftKey && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === "l" && !t.isContentEditable && t.tagName !== "TEXTAREA" && t.tagName !== "INPUT") {
          e.preventDefault();
          layout();
        }
      }}
    >
      <Whiteboard
        ref={setApi}
        defaultValue={initial.current}
        onChange={onChange}
        tools={FLOWCHART_TOOLS}
        sketchy={sketchy}
        showMinimap={showMinimap}
        gridSnap={gridSnap}
        defaultRoute={route}
        connectHandles="plus"
        onConnectToEmpty={addStep}
        label="Flowchart"
        fileName="flowchart"
        hints={["Drag a + to add the next step", "Double-click to rename", "Shift + L tidies the chart"]}
        toolbarExtra={() => (
          <button type="button" className={cn(iconButton, "w-auto gap-1.5 px-2.5 text-xs font-medium")} aria-label="Auto layout" aria-keyshortcuts="Shift+L" title="Auto layout (Shift L)" onClick={() => layout()}>
            <Workflow className="size-4" />
            <span className="hidden sm:inline">Auto layout</span>
          </button>
        )}
      />
    </div>
  );
}
