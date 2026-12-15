// AI flowchart canvas: trigger, condition and action steps on a dotted canvas.
// Drag a step and its curved edges follow in real time; drag the empty
// background to pan (the dots travel with it). "Add step" appends an action
// after the selected step (or the last one) and springs it in. Steps are
// focusable: arrow keys nudge the selected step, Delete is not offered so the
// demo can't be emptied. Self-contained: positions live in state, edges are
// plain SVG cubic curves from a step's right port to the next step's left port.

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Crosshair, GitBranch, Mail, Plus, Siren, Zap, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

type Kind = "trigger" | "condition" | "action";
export type FlowNode = { id: string; kind: Kind; title: string; sub: string; x: number; y: number };
export type FlowEdge = { from: string; to: string; label?: string };

const W = 176;
const H = 60;
const KIND: Record<Kind, { icon: LucideIcon; tone: string; label: string }> = {
  trigger: { icon: Zap, tone: "bg-warning/25 text-foreground", label: "Trigger" },
  condition: { icon: GitBranch, tone: "bg-accent text-accent-foreground", label: "Condition" },
  action: { icon: Mail, tone: "bg-success/15 text-success", label: "Action" },
};
const EXTRA = [
  { title: "Post to #support", sub: "Send message" },
  { title: "Create ticket", sub: "Add to queue" },
  { title: "Tag as priority", sub: "Update record" },
  { title: "Notify account owner", sub: "Send email" },
];

const NODES: FlowNode[] = [
  { id: "n1", kind: "trigger", title: "New support email", sub: "When received", x: 24, y: 96 },
  { id: "n2", kind: "condition", title: "Sentiment negative?", sub: "If score < 0.3", x: 236, y: 96 },
  { id: "n3", kind: "action", title: "Page on-call", sub: "Send alert", x: 448, y: 28 },
  { id: "n4", kind: "action", title: "Send auto-reply", sub: "Send email", x: 448, y: 166 },
];
const EDGES: FlowEdge[] = [{ from: "n1", to: "n2" }, { from: "n2", to: "n3", label: "Yes" }, { from: "n2", to: "n4", label: "No" }];

export type AiFlowchartCanvasProps = {
  nodes?: FlowNode[];
  edges?: FlowEdge[];
  /** Canvas height in px. */
  height?: number;
  /** Edge stroke width. */
  edgeWidth?: number;
  /** Dot spacing in px. */
  grid?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiFlowchartCanvas({ nodes: initialNodes = NODES, edges: initialEdges = EDGES, height = 300, edgeWidth = 1.75, grid = 20, corner = 16, sound = true, className }: AiFlowchartCanvasProps) {
  const [nodes, setNodes] = useState(initialNodes);
  const [edges, setEdges] = useState(initialEdges);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [sel, setSel] = useState<string | null>("n2");
  const [dragging, setDragging] = useState<string | null>(null);
  const drag = useRef<{ kind: "node" | "pan"; id?: string; px: number; py: number; ox: number; oy: number; moved: boolean } | null>(null);
  const added = useRef(0);
  const play = (n: Parameters<typeof playSound>[0]) => sound && playSound(n);
  const byId = (id: string) => nodes.find((n) => n.id === id);

  const onDown = (e: React.PointerEvent, id?: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const n = id ? byId(id) : undefined;
    drag.current = { kind: n ? "node" : "pan", id, px: e.clientX, py: e.clientY, ox: n?.x ?? pan.x, oy: n?.y ?? pan.y, moved: false };
    if (n) {
      setSel(n.id);
      setDragging(n.id);
      play("press");
    }
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    if (!d.moved && Math.hypot(dx, dy) < 3) return;
    d.moved = true;
    if (d.kind === "pan") setPan({ x: d.ox + dx, y: d.oy + dy });
    else setNodes((ns) => ns.map((n) => (n.id === d.id ? { ...n, x: d.ox + dx, y: d.oy + dy } : n)));
  };
  const onUp = () => {
    if (drag.current?.kind === "node") play("release");
    drag.current = null;
    setDragging(null);
  };
  const onKey = (e: React.KeyboardEvent, id: string) => {
    const k: Record<string, [number, number]> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] };
    if (!k[e.key]) return;
    e.preventDefault();
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, x: n.x + k[e.key][0], y: n.y + k[e.key][1] } : n)));
  };

  const addStep = () => {
    const from = byId(sel ?? "") ?? nodes[nodes.length - 1];
    const meta = EXTRA[added.current++ % EXTRA.length];
    const id = `n${nodes.length + 1 + added.current * 100}`;
    const siblings = edges.filter((e) => e.from === from.id).length;
    const node: FlowNode = { id, kind: "action", ...meta, x: from.x + W + 52, y: from.y + (siblings % 2 ? -1 : 1) * Math.ceil(siblings / 2) * 78 };
    setNodes((ns) => [...ns, node]);
    setEdges((es) => [...es, { from: from.id, to: id }]);
    setSel(id);
    play("pop");
  };

  const path = (a: FlowNode, b: FlowNode) => {
    const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2;
    const c = Math.max(48, Math.abs(x2 - x1) * 0.5);
    return `M${x1} ${y1} C${x1 + c} ${y1} ${x2 - c} ${y2} ${x2} ${y2}`;
  };

  return (
    <div style={{ borderRadius: corner, height }} className={cn("relative w-full max-w-2xl overflow-hidden border bg-card shadow-card", className)}>
      <div
        role="application"
        aria-label="Workflow canvas. Drag steps to move them; drag the background to pan."
        onPointerDown={(e) => onDown(e)}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        style={{
          backgroundImage: "radial-gradient(circle, var(--border) 1.2px, transparent 1.4px)",
          backgroundSize: `${grid}px ${grid}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
        className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
      >
        <div style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }} className="absolute start-0 top-0" dir="ltr">
          <svg width={1} height={1} className="absolute overflow-visible" aria-hidden>
            {edges.map((e) => {
              const a = byId(e.from), b = byId(e.to);
              if (!a || !b) return null;
              const hot = dragging === a.id || dragging === b.id;
              return (
                <g key={`${e.from}-${e.to}`}>
                  <motion.path initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 0.45 }} d={path(a, b)} fill="none" strokeWidth={edgeWidth} strokeLinecap="round" stroke={hot ? "var(--primary)" : "var(--muted-foreground)"} strokeOpacity={hot ? 1 : 0.55} />
                  {e.label && (
                    <foreignObject x={(a.x + W + b.x) / 2 - 18} y={(a.y + b.y) / 2 + H / 2 - 10} width={36} height={20} className="overflow-visible">
                      <span className="flex h-5 items-center justify-center rounded-full border bg-card text-[10px] font-medium text-muted-foreground">{e.label}</span>
                    </foreignObject>
                  )}
                </g>
              );
            })}
          </svg>
          <AnimatePresence>
            {nodes.map((n) => {
              const K = KIND[n.kind];
              const Icon = n.id === "n3" ? Siren : K.icon;
              const on = sel === n.id;
              return (
                <motion.div
                  key={n.id}
                  role="group"
                  tabIndex={0}
                  aria-label={`${K.label}: ${n.title}`}
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: dragging === n.id ? 1.04 : 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 480, damping: 26 }}
                  onPointerDown={(e) => onDown(e, n.id)}
                  onFocus={() => setSel(n.id)}
                  onKeyDown={(e) => onKey(e, n.id)}
                  style={{ width: W, height: H, left: n.x, top: n.y }}
                  className={cn(
                    "absolute flex cursor-grab items-center gap-2.5 rounded-2xl border bg-card px-2.5 shadow-card transition-shadow focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing",
                    on && "border-primary/60 shadow-raised",
                  )}
                >
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-xl", K.tone)}><Icon className="size-4" /></span>
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate text-[13px] font-medium">{n.title}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{n.sub}</span>
                  </span>
                  <span className="absolute -start-1 top-1/2 size-2 -translate-y-1/2 rounded-full border bg-card" />
                  <span className="absolute -end-1 top-1/2 size-2 -translate-y-1/2 rounded-full border bg-card" />
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
      <div className="absolute inset-x-3 bottom-3 flex items-center justify-between">
        <button
          type="button"
          onClick={addStep}
          className="flex min-h-10 items-center gap-1.5 rounded-full border bg-card px-3.5 text-sm font-medium shadow-raised transition-transform hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Plus className="size-4" /> Add step
        </button>
        <button
          type="button"
          aria-label="Reset view"
          onClick={() => {
            play("click");
            setPan({ x: 0, y: 0 });
          }}
          className="flex size-10 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-card transition-transform hover:text-foreground active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Crosshair className="size-4" />
        </button>
      </div>
    </div>
  );
}
