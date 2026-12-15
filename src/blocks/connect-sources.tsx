// Connect sources: data sources on one side, your workspace hub on the other.
// Press a source to connect it: it spins for a moment, ticks, and a curved
// wire draws itself across to the hub, with a small pulse of data flowing
// along it. Press again to disconnect and the wire retracts. The hub counts
// what is connected. Sources are toggle buttons (aria-pressed) announcing
// their state; wires are measured from the real layout, so they follow the
// sources in RTL. The flowing pulse pauses offscreen and with reduced motion.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { Check, CreditCard, Database, LoaderCircle, Sheet, Webhook, Zap } from "lucide-react";

import { cn } from "@/lib/cn";

export type Source = { id: string; name: string; detail?: string; icon: ReactNode };
type State = "off" | "connecting" | "on";

export type ConnectSourcesProps = {
  sources?: Source[];
  hubLabel?: string;
  onChange?: (connected: string[]) => void;
  /** How long a connection takes, in ms. */
  connectTime?: number;
  /** How much the wires bend, 0 (straight) to 100. */
  curve?: number;
  /** Show data flowing along connected wires. */
  flow?: boolean;
  className?: string;
};

const DEFAULT_SOURCES: Source[] = [
  { id: "pg", name: "Postgres", detail: "prod-db", icon: <Database className="size-4" /> },
  { id: "stripe", name: "Payments", detail: "Stripe", icon: <CreditCard className="size-4" /> },
  { id: "sheets", name: "Sheets", detail: "Budget 2026", icon: <Sheet className="size-4" /> },
  { id: "hooks", name: "Webhooks", detail: "3 endpoints", icon: <Webhook className="size-4" /> },
];

export function ConnectSources({ sources = DEFAULT_SOURCES, hubLabel = "Workspace", onChange, connectTime = 1000, curve = 60, flow = true, className }: ConnectSourcesProps) {
  const [states, setStates] = useState<Record<string, State>>(() => ({ [sources[0]?.id ?? ""]: "on" }));
  const box = useRef<HTMLDivElement>(null);
  const hub = useRef<HTMLSpanElement>(null);
  const chips = useRef(new Map<string, HTMLButtonElement>());
  const [paths, setPaths] = useState<Record<string, string>>({});
  const [size, setSize] = useState({ w: 0, h: 0 });
  const timers = useRef(new Map<string, number>());
  const inView = useInView(box);
  const reduce = useReducedMotion();

  const ids = sources.map((s) => s.id).join("|");
  // Measure each wire from its source's facing edge to the hub's facing edge.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const o = el.getBoundingClientRect();
      const h = hub.current?.getBoundingClientRect();
      if (!h) return;
      const next: Record<string, string> = {};
      chips.current.forEach((chip, id) => {
        const c = chip.getBoundingClientRect();
        const hubRight = h.left + h.width / 2 > c.left + c.width / 2;
        const x1 = (hubRight ? c.right : c.left) - o.left;
        const y1 = c.top + c.height / 2 - o.top;
        const x2 = (hubRight ? h.left : h.right) - o.left;
        const y2 = h.top + h.height / 2 - o.top;
        const bend = (x2 - x1) * (curve / 100) * 0.6;
        next[id] = `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
      });
      setPaths(next);
      setSize({ w: o.width, h: o.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // Keyed by ids, so a parent passing a fresh array each render does not re-measure forever.
  }, [curve, ids]);

  useEffect(() => {
    const t = timers.current;
    return () => t.forEach((id) => window.clearTimeout(id));
  }, []);

  // Tell the parent whenever the set of connected sources changes (not on first render).
  const reported = useRef<string | null>(null);
  const change = useRef(onChange);
  change.current = onChange;
  useEffect(() => {
    const on = Object.keys(states).filter((k) => states[k] === "on");
    const key = on.join(",");
    if (reported.current !== null && reported.current !== key) change.current?.(on);
    reported.current = key;
  }, [states]);
  const toggle = (id: string) => {
    const now = states[id] ?? "off";
    if (now === "connecting") return;
    if (now === "on") {
      setStates((s) => ({ ...s, [id]: "off" }));
      return;
    }
    setStates((s) => ({ ...s, [id]: "connecting" }));
    timers.current.set(
      id,
      window.setTimeout(() => setStates((s) => ({ ...s, [id]: "on" })), connectTime),
    );
  };

  const count = sources.filter((s) => states[s.id] === "on").length;
  return (
    <div ref={box} className={cn("relative flex w-80 max-w-full items-center justify-between gap-10", className)}>
      <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={size.w} height={size.h}>
        {sources.map((s) => {
          const d = paths[s.id];
          if (!d) return null;
          const on = states[s.id] === "on";
          return (
            <g key={s.id}>
              <path d={d} fill="none" stroke="var(--border)" strokeWidth={1.5} strokeDasharray="3 4" />
              <motion.path
                d={d}
                fill="none"
                stroke="var(--primary)"
                strokeWidth={2}
                strokeLinecap="round"
                initial={false}
                animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
                transition={{ pathLength: { type: "spring", stiffness: 120, damping: 20 }, opacity: { duration: on ? 0.1 : 0.3, delay: on ? 0 : 0.2 } }}
              />
              {/* A short bright dash travelling toward the hub: data on the move. */}
              {on && flow && inView && !reduce && (
                <motion.path
                  d={d}
                  fill="none"
                  stroke="var(--primary-foreground)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  initial={{ pathLength: 0.08, pathOffset: 0, opacity: 0 }}
                  animate={{ pathOffset: [0, 0.92], opacity: [0, 0.9, 0.9, 0] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
                />
              )}
            </g>
          );
        })}
      </svg>

      <ul className="relative flex flex-col gap-2" aria-label="Data sources">
        {sources.map((s) => {
          const st = states[s.id] ?? "off";
          return (
            <li key={s.id}>
              <motion.button
                ref={(el) => {
                  if (el) chips.current.set(s.id, el);
                  else chips.current.delete(s.id);
                }}
                type="button"
                aria-pressed={st === "on"}
                aria-busy={st === "connecting"}
                aria-label={`${s.name}${s.detail ? `, ${s.detail}` : ""}: ${st === "on" ? "connected" : st === "connecting" ? "connecting" : "not connected"}`}
                onClick={() => toggle(s.id)}
                whileTap={{ scale: 0.96 }}
                className={cn(
                  "flex h-11 w-40 items-center gap-2.5 rounded-xl border bg-card px-2 text-start shadow-card transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  st === "on" ? "border-primary/50" : "hover:bg-muted",
                )}
              >
                <span aria-hidden className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors", st === "on" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                  {s.icon}
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-xs font-medium">{s.name}</span>
                  {s.detail && <span className="block truncate text-[11px] text-muted-foreground">{s.detail}</span>}
                </span>
                <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {st === "connecting" && (
                      <motion.span key="c" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <LoaderCircle className="size-3.5 text-muted-foreground motion-safe:animate-spin" />
                      </motion.span>
                    )}
                    {st === "on" && (
                      <motion.span key="o" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 600, damping: 16 }}>
                        <Check className="size-3.5 text-primary" strokeWidth={3} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </motion.button>
            </li>
          );
        })}
      </ul>

      <div className="relative flex shrink-0 flex-col items-center gap-1.5">
        <motion.span
          ref={hub}
          key={count}
          initial={{ scale: count ? 0.88 : 1 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 12 }}
          className={cn("flex size-14 items-center justify-center rounded-2xl border shadow-raised transition-colors duration-300", count ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground")}
        >
          <Zap className="size-6" aria-hidden />
        </motion.span>
        <span className="text-xs font-medium">{hubLabel}</span>
        <span className="text-[11px] tabular-nums text-muted-foreground" aria-live="polite">
          {count} of {sources.length} connected
        </span>
      </div>
    </div>
  );
}
