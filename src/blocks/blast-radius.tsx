// Blast radius: a service dependency map that answers "what breaks if this
// fails?". Hovering (or focusing) a service sends rings rippling out from it,
// then lights everything that depends on it hop by hop — the edges of the
// failure path turn red and the affected services tint and shake in the order
// the outage would reach them. The readout counts how many services go down.
// Every service is a real button; Tab walks them. Reduced motion keeps the
// colours and the count but drops the ripples and the shake. The map keeps
// its layout in RTL (it is a diagram, not a reading order).

import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Database, Globe, HardDrive, Layers, Search, Server, ShieldCheck, ShoppingCart, Smartphone, Users } from "lucide-react";

import { cn } from "@/lib/cn";

export type BlastNode = { id: string; label: string; x: number; y: number; icon?: typeof Server };

export type BlastRadiusProps = {
  nodes?: BlastNode[];
  /** [dependent, dependency] pairs: the first breaks when the second fails. */
  edges?: [string, string][];
  /** Delay between hops of the outage, in ms. */
  stagger?: number;
  /** Number of ripple rings from the failing service, 0–4. */
  ripples?: number;
  /** Ripple speed, 0–100. */
  rippleSpeed?: number;
  className?: string;
};

const DEFAULT_NODES: BlastNode[] = [
  { id: "web", label: "Web app", x: 18, y: 12, icon: Globe },
  { id: "mobile", label: "Mobile", x: 50, y: 12, icon: Smartphone },
  { id: "partners", label: "Partners", x: 82, y: 12, icon: Users },
  { id: "gateway", label: "Gateway", x: 50, y: 38, icon: Layers },
  { id: "auth", label: "Auth", x: 18, y: 63, icon: ShieldCheck },
  { id: "orders", label: "Orders", x: 50, y: 63, icon: ShoppingCart },
  { id: "search", label: "Search", x: 82, y: 63, icon: Search },
  { id: "postgres", label: "Postgres", x: 30, y: 89, icon: Database },
  { id: "redis", label: "Redis", x: 60, y: 89, icon: Server },
  { id: "storage", label: "Storage", x: 86, y: 89, icon: HardDrive },
];

const DEFAULT_EDGES: [string, string][] = [
  ["web", "gateway"],
  ["mobile", "gateway"],
  ["partners", "gateway"],
  ["gateway", "auth"],
  ["gateway", "orders"],
  ["gateway", "search"],
  ["auth", "postgres"],
  ["auth", "redis"],
  ["orders", "postgres"],
  ["search", "redis"],
  ["search", "storage"],
];

/** Hop distance from the failing node to everything that (transitively) depends on it. */
function blast(origin: string, edges: [string, string][]) {
  const hops = new Map<string, number>([[origin, 0]]);
  const queue = [origin];
  while (queue.length) {
    const cur = queue.shift() as string;
    for (const [dep, on] of edges) {
      if (on === cur && !hops.has(dep)) {
        hops.set(dep, (hops.get(cur) ?? 0) + 1);
        queue.push(dep);
      }
    }
  }
  return hops;
}

export function BlastRadius({ nodes = DEFAULT_NODES, edges = DEFAULT_EDGES, stagger = 180, ripples = 2, rippleSpeed = 50, className }: BlastRadiusProps) {
  const reduce = useReducedMotion();
  const [origin, setOrigin] = useState<string | null>(null);
  const hops = useMemo(() => (origin ? blast(origin, edges) : new Map<string, number>()), [origin, edges]);
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const affected = Math.max(0, hops.size - 1);
  const o = origin ? byId.get(origin) : null;
  const depth = Math.max(0, ...hops.values());
  const rippleDur = 1.8 - (rippleSpeed / 100) * 1.2;

  return (
    <div className={cn("w-full max-w-md", className)}>
      <div className="mb-2 flex items-baseline gap-2 text-xs" aria-live="polite">
        {o ? (
          <>
            <span className="font-medium">If {o.label} fails</span>
            <span className={cn("ms-auto tabular-nums", affected ? "text-destructive" : "text-success")}>
              {affected ? `${affected} service${affected > 1 ? "s" : ""} down · ${depth} hop${depth > 1 ? "s" : ""}` : "Nothing depends on it"}
            </span>
          </>
        ) : (
          <>
            <span className="font-medium">Blast radius</span>
            <span className="ms-auto text-muted-foreground">Hover a service</span>
          </>
        )}
      </div>

      <div className="relative aspect-[16/11] w-full" onPointerLeave={() => setOrigin(null)}>
        <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {edges.map(([a, b]) => {
            const A = byId.get(a);
            const B = byId.get(b);
            if (!A || !B) return null;
            const hit = hops.has(a) && hops.has(b) && (hops.get(a) ?? 0) === (hops.get(b) ?? 0) + 1;
            const delay = hit ? ((hops.get(b) ?? 0) * stagger) / 1000 : 0;
            return (
              <g key={`${a}-${b}`}>
                <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--border)" strokeWidth={1.25} vectorEffect="non-scaling-stroke" />
                <motion.line
                  x1={B.x}
                  y1={B.y}
                  stroke="var(--destructive)"
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                  initial={false}
                  // The red line grows from the failing dependency toward its dependent.
                  animate={{ x2: hit ? A.x : B.x, y2: hit ? A.y : B.y, opacity: hit ? 1 : 0 }}
                  transition={{ x2: { duration: reduce ? 0 : stagger / 1000, delay, ease: "easeOut" }, y2: { duration: reduce ? 0 : stagger / 1000, delay, ease: "easeOut" }, opacity: { duration: 0.15, delay: hit ? delay : 0 } }}
                />
              </g>
            );
          })}
        </svg>

        {/* Ripples from the failing service, clipped to the map. */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
          <AnimatePresence>
            {o &&
              !reduce &&
              Array.from({ length: ripples }, (_, r) => (
                <motion.span
                  key={`${o.id}-${r}`}
                  className="pointer-events-none absolute size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-destructive"
                  style={{ left: `${o.x}%`, top: `${o.y}%` }}
                  initial={{ scale: 0.2, opacity: 0.7 }}
                  animate={{ scale: 2.4, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: rippleDur, delay: (r * rippleDur) / Math.max(1, ripples), repeat: Infinity, ease: "easeOut" }}
                />
              ))}
          </AnimatePresence>
        </div>

        {nodes.map((n) => {
          const hop = hops.get(n.id);
          const down = hop !== undefined;
          const isOrigin = hop === 0;
          const Icon = n.icon ?? Server;
          return (
            <motion.button
              key={n.id}
              type="button"
              aria-label={`${n.label}. Show what fails with it.`}
              onPointerEnter={() => setOrigin(n.id)}
              onFocus={() => setOrigin(n.id)}
              onBlur={() => setOrigin(null)}
              className={cn(
                "absolute flex h-10 -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-lg border bg-card px-1.5 text-[10px] font-medium shadow-card outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 ",
                down && "border-destructive/60 text-destructive",
                isOrigin && "bg-destructive text-primary-foreground",
                origin && !down && "opacity-50",
              )}
              style={{ left: `${n.x}%`, top: `${n.y}%`, transitionDelay: down && !isOrigin ? `${(hop ?? 0) * stagger}ms` : "0ms" }}
              animate={down && !isOrigin && !reduce ? { x: [0, -2, 2, -1, 1, 0] } : { x: 0 }}
              transition={{ duration: 0.35, delay: ((hop ?? 0) * stagger) / 1000 }}
            >
              <Icon className="size-3 shrink-0" />
              <span className="whitespace-nowrap">{n.label}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
