// Money flow: a Sankey diagram of where a month's money comes from and where
// it goes — income sources on the start side pour into one account, which
// splits into spending and saving on the end side. Ribbon widths are to
// scale. Hovering a ribbon lights it and sends a stream of dashes along it;
// hovering a node lights every ribbon that touches it. Everything else fades,
// and the readout names the flow, amount and share. Keyboard: the diagram is
// focusable and the arrow keys step through the flows. Reduced motion keeps
// the highlight but stills the stream. The diagram mirrors in RTL so money
// still flows from the start side to the end side; figures stay LTR.

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type FlowNode = { label: string; amount: number; color?: string };

export type MoneyFlowProps = {
  sources?: FlowNode[];
  hub?: string;
  targets?: FlowNode[];
  /** How far the ribbons bow, 0 (straight) to 100. */
  curvature?: number;
  /** Node bar width in px. */
  nodeWidth?: number;
  /** Speed of the dashes along a lit ribbon; 0 turns them off. */
  flowSpeed?: number;
  height?: number;
  className?: string;
};

const DEFAULT_SOURCES: FlowNode[] = [
  { label: "Salary", amount: 6200, color: "var(--chart-1)" },
  { label: "Freelance", amount: 1800, color: "var(--chart-2)" },
  { label: "Dividends", amount: 400, color: "var(--chart-3)" },
];

const DEFAULT_TARGETS: FlowNode[] = [
  { label: "Housing", amount: 2100, color: "var(--chart-5)" },
  { label: "Savings", amount: 2600, color: "var(--success)" },
  { label: "Investing", amount: 1500, color: "var(--chart-4)" },
  { label: "Food", amount: 900, color: "var(--chart-3)" },
  { label: "Transport", amount: 450, color: "var(--chart-2)" },
  { label: "Other", amount: 850, color: "var(--muted-foreground)" },
];

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const LABEL_W = 64;
const GAP = 6;

type Hover = { kind: "flow"; side: "in" | "out"; i: number } | { kind: "node"; side: "in" | "out" | "hub"; i: number } | null;

export function MoneyFlow({
  sources = DEFAULT_SOURCES,
  hub = "Checking",
  targets = DEFAULT_TARGETS,
  curvature = 55,
  nodeWidth = 8,
  flowSpeed = 50,
  height = 190,
  className,
}: MoneyFlowProps) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [rtl, setRtl] = useState(false);
  const [hover, setHover] = useState<Hover>(null);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    setRtl(getComputedStyle(el).direction === "rtl");
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const total = sources.reduce((s, n) => s + n.amount, 0);
  const rows = Math.max(sources.length, targets.length);
  const k = (height - GAP * (rows - 1)) / total;

  // Logical x positions (start = 0); mirrored at the end for RTL.
  const xL = LABEL_W;
  const xR = width - LABEL_W - nodeWidth;
  const xH = (width - nodeWidth) / 2;
  const fx = (x: number, w = 0) => (rtl ? width - x - w : x);

  const stack = (nodes: FlowNode[]) => {
    const used = nodes.reduce((s, n) => s + n.amount * k, 0) + GAP * (nodes.length - 1);
    let y = (height - used) / 2;
    return nodes.map((n) => {
      const top = y;
      y += n.amount * k + GAP;
      return { top, h: n.amount * k };
    });
  };
  const L = stack(sources);
  const R = stack(targets);
  const hubTop = (height - total * k) / 2;

  const ribbon = (x0: number, a0: number, a1: number, x1: number, b0: number, b1: number) => {
    const c = (curvature / 100) * (x1 - x0);
    const X0 = fx(x0);
    const X1 = fx(x1);
    const C0 = fx(x0 + c);
    const C1 = fx(x1 - c);
    return {
      band: `M${X0},${a0}C${C0},${a0} ${C1},${b0} ${X1},${b0}L${X1},${b1}C${C1},${b1} ${C0},${a1} ${X0},${a1}Z`,
      mid: `M${X0},${(a0 + a1) / 2}C${C0},${(a0 + a1) / 2} ${C1},${(b0 + b1) / 2} ${X1},${(b0 + b1) / 2}`,
    };
  };

  let inCursor = hubTop;
  const inFlows = sources.map((s, i) => {
    const b0 = inCursor;
    inCursor += s.amount * k;
    return { ...ribbon(xL + nodeWidth, L[i].top, L[i].top + L[i].h, xH, b0, inCursor), node: s };
  });
  let outCursor = hubTop;
  const outFlows = targets.map((t, i) => {
    const a0 = outCursor;
    outCursor += t.amount * k;
    return { ...ribbon(xH + nodeWidth, a0, outCursor, xR, R[i].top, R[i].top + R[i].h), node: t };
  });

  const lit = (side: "in" | "out", i: number) => {
    if (!hover) return null;
    if (hover.kind === "flow") return hover.side === side && hover.i === i;
    if (hover.side === "hub") return true;
    return hover.side === side && hover.i === i;
  };

  const readout = (() => {
    if (!hover) return { title: `${usd(total)} in, ${usd(total)} out`, note: "This month" };
    if (hover.kind === "node" && hover.side === "hub") return { title: `${hub}: ${usd(total)}`, note: `${sources.length} in · ${targets.length} out` };
    const n = hover.side === "in" ? sources[hover.i] : targets[hover.i];
    const t = hover.side === "in" ? `${n.label} → ${hub}` : `${hub} → ${n.label}`;
    return { title: `${t}: ${usd(n.amount)}`, note: `${Math.round((n.amount / total) * 100)}% of ${hover.side === "in" ? "income" : "spend"}` };
  })();

  const flowsList = [...sources.map((_, i) => ({ side: "in" as const, i })), ...targets.map((_, i) => ({ side: "out" as const, i }))];
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const pos = hover?.kind === "flow" ? flowsList.findIndex((f) => f.side === hover.side && f.i === hover.i) : -1;
    const delta = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (e.key === "Escape") return setHover(null);
    if (!delta) return;
    e.preventDefault();
    const next = flowsList[(pos + delta + flowsList.length) % flowsList.length];
    setHover({ kind: "flow", ...next });
  };

  const dash = flowSpeed > 0 && !reduce;
  const duration = 3.2 - (flowSpeed / 100) * 2.6;

  const renderFlow = (f: { band: string; mid: string; node: FlowNode }, side: "in" | "out", i: number) => {
    const state = lit(side, i);
    const color = f.node.color ?? "var(--chart-1)";
    return (
      <g key={`${side}-${f.node.label}`} onPointerEnter={() => setHover({ kind: "flow", side, i })}>
        <motion.path d={f.band} fill={color} initial={false} animate={{ fillOpacity: state === null ? 0.28 : state ? 0.55 : 0.08 }} transition={{ duration: 0.2 }} />
        {dash && state && (
          <motion.path
            d={f.mid}
            fill="none"
            stroke="var(--card)"
            strokeOpacity={0.85}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeDasharray="1 9"
            initial={{ strokeDashoffset: 0, opacity: 0 }}
            animate={{ strokeDashoffset: -40, opacity: 1 }}
            transition={{ strokeDashoffset: { duration, ease: "linear", repeat: Infinity }, opacity: { duration: 0.2 } }}
            className="pointer-events-none"
          />
        )}
      </g>
    );
  };

  const nodeRect = (x: number, top: number, h: number, color: string, on: boolean | null, onEnter: () => void, key: string) => (
    <motion.rect
      key={key}
      x={fx(x, nodeWidth)}
      y={top}
      width={nodeWidth}
      height={Math.max(1, h)}
      rx={Math.min(3, nodeWidth / 2)}
      fill={color}
      initial={false}
      animate={{ opacity: on === false ? 0.3 : 1 }}
      onPointerEnter={onEnter}
    />
  );

  const labelStyle = (start: boolean) => (start !== rtl ? "end" : "start");

  return (
    <div className={cn("w-full max-w-lg", className)}>
      <div className="mb-2 flex items-baseline gap-2 text-xs">
        <span dir="ltr" className="truncate font-medium tabular-nums">{readout.title}</span>
        <span className="ms-auto shrink-0 text-muted-foreground">{readout.note}</span>
      </div>
      <div
        ref={box}
        tabIndex={0}
        role="img"
        aria-label={`Money flow. ${readout.title}. ${readout.note}. Use arrow keys to step through the flows.`}
        className="rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        onKeyDown={onKey}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setHover(null);
        }}
        onPointerLeave={() => setHover(null)}
      >
        {/* Direction ltr so text-anchor is physical; the layout is mirrored by hand for RTL. */}
        <svg width={width} height={height} className="block overflow-visible" style={{ direction: "ltr" }}>
          {inFlows.map((f, i) => renderFlow(f, "in", i))}
          {outFlows.map((f, i) => renderFlow(f, "out", i))}

          {sources.map((s, i) => nodeRect(xL, L[i].top, L[i].h, s.color ?? "var(--chart-1)", lit("in", i), () => setHover({ kind: "node", side: "in", i }), `ln-${s.label}`))}
          {targets.map((t, i) => nodeRect(xR, R[i].top, R[i].h, t.color ?? "var(--chart-1)", lit("out", i), () => setHover({ kind: "node", side: "out", i }), `rn-${t.label}`))}
          {nodeRect(xH, hubTop, total * k, "var(--foreground)", hover ? true : null, () => setHover({ kind: "node", side: "hub", i: 0 }), "hub")}

          {sources.map((s, i) => (
            <text key={`lt-${s.label}`} x={fx(xL - 6)} y={L[i].top + L[i].h / 2} dy="0.35em" textAnchor={labelStyle(true)} fontSize={10} fill={lit("in", i) === false ? "var(--muted-foreground)" : "var(--foreground)"} className="pointer-events-none">
              {s.label}
            </text>
          ))}
          {targets.map((t, i) => (
            <text key={`rt-${t.label}`} x={fx(xR + nodeWidth + 6)} y={R[i].top + R[i].h / 2} dy="0.35em" textAnchor={labelStyle(false)} fontSize={10} fill={lit("out", i) === false ? "var(--muted-foreground)" : "var(--foreground)"} className="pointer-events-none">
              {t.label}
            </text>
          ))}
          <text x={fx(xH + nodeWidth / 2)} y={hubTop - 6} textAnchor="middle" fontSize={10} fontWeight={600} fill="var(--foreground)" className="pointer-events-none">
            {hub}
          </text>
        </svg>
      </div>
      <span className="sr-only" aria-live="polite">
        {focused ? `${readout.title}. ${readout.note}` : ""}
      </span>
    </div>
  );
}
