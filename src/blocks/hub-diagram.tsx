// Hub diagram: your product in the middle with its integrations around it,
// joined by spokes that carry little packets of data back and forth. Hovering
// (or focusing) an integration lights its spoke, speeds its packets up, lifts
// the tile, fades the rest, and a status card under the hub shows what flows
// through it. Each integration is a real button; Tab walks them. Packets are
// a looping animation, so with reduced motion (or offscreen) they are hidden and the spoke
// highlight does the work. The layout is a circle and reads the same in RTL.

import { useRef, useState, type ComponentType } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { Calendar, Cloud, CreditCard, Database, Mail, MessageSquare, Sparkles, Webhook } from "lucide-react";

import { cn } from "@/lib/cn";

export type HubSpoke = { label: string; detail: string; icon: ComponentType<{ className?: string }>; color?: string };

export type HubDiagramProps = {
  hub?: string;
  spokes?: HubSpoke[];
  /** How many of the spokes to show, 3–8. */
  count?: number;
  /** Distance of the tiles from the hub, as a share of the box, 25–46. */
  radius?: number;
  /** Packet speed, 0 (off) to 100. */
  speed?: number;
  /** Dashed orbit ring behind the tiles. */
  showOrbit?: boolean;
  className?: string;
};

const DEFAULT_SPOKES: HubSpoke[] = [
  { label: "Payments", detail: "1,284 charges/h", icon: CreditCard, color: "var(--chart-1)" },
  { label: "Email", detail: "8.2k sent today", icon: Mail, color: "var(--chart-2)" },
  { label: "Chat", detail: "312 messages/h", icon: MessageSquare, color: "var(--chart-3)" },
  { label: "Calendar", detail: "46 events synced", icon: Calendar, color: "var(--chart-4)" },
  { label: "Warehouse", detail: "Synced 2 min ago", icon: Database, color: "var(--chart-5)" },
  { label: "Webhooks", detail: "99.98% delivered", icon: Webhook, color: "var(--chart-1)" },
  { label: "Storage", detail: "1.4 TB · 3 regions", icon: Cloud, color: "var(--chart-2)" },
  { label: "AI", detail: "2.1k completions/h", icon: Sparkles, color: "var(--chart-4)" },
];

export function HubDiagram({ hub = "Acme", spokes = DEFAULT_SPOKES, count = 6, radius = 38, speed = 50, showOrbit = true, className }: HubDiagramProps) {
  const reduce = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  // The packets loop forever, so they only run while the diagram is on screen.
  const inView = useInView(box);
  const list = spokes.slice(0, Math.max(3, Math.min(spokes.length, count)));
  const pos = list.map((_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / list.length;
    return { x: 50 + Math.cos(a) * radius, y: 50 + Math.sin(a) * radius };
  });
  const base = 3.2 - (speed / 100) * 2.4;
  const cur = active === null ? null : list[active];

  return (
    <div ref={box} className={cn("relative mx-auto aspect-[4/3] w-full max-w-sm", className)} onPointerLeave={() => setActive(null)}>
      <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {showOrbit && (
          <ellipse cx={50} cy={50} rx={radius} ry={radius} fill="none" stroke="var(--border)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
        )}
        {pos.map((p, i) => {
          const on = active === i;
          return (
            <motion.line
              key={list[i].label}
              x1={50}
              y1={50}
              x2={p.x}
              y2={p.y}
              vectorEffect="non-scaling-stroke"
              initial={false}
              animate={{ stroke: on ? list[i].color ?? "var(--primary)" : "var(--border)", strokeWidth: on ? 2 : 1.25, opacity: active !== null && !on ? 0.4 : 1 }}
              transition={{ duration: 0.2 }}
            />
          );
        })}
      </svg>

      {/* Packets: one each way per spoke, faster on the hovered one. */}
      {!reduce &&
        inView &&
        speed > 0 &&
        pos.map((p, i) => {
          const on = active === i;
          const dur = on ? base * 0.45 : base;
          const color = list[i].color ?? "var(--primary)";
          return [0, 1].map((dir) => (
            <motion.span
              key={`${list[i].label}-${dir}-${on}`}
              aria-hidden
              className="pointer-events-none absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ background: color, boxShadow: on ? `0 0 8px ${color}` : undefined }}
              initial={{ left: `${dir ? p.x : 50}%`, top: `${dir ? p.y : 50}%`, opacity: 0 }}
              animate={{ left: [`${dir ? p.x : 50}%`, `${dir ? 50 : p.x}%`], top: [`${dir ? p.y : 50}%`, `${dir ? 50 : p.y}%`], opacity: [0, active !== null && !on ? 0.25 : 1, active !== null && !on ? 0.25 : 1, 0] }}
              transition={{ duration: dur, repeat: Infinity, ease: "easeInOut", delay: (i * 0.37 + dir * dur * 0.5) % dur, opacity: { duration: dur, repeat: Infinity, times: [0, 0.15, 0.85, 1], delay: (i * 0.37 + dir * dur * 0.5) % dur } }}
            />
          ));
        })}

      {/* Hub. */}
      <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-[1.75rem] flex-col items-center">
        <motion.div
          className="relative flex size-14 items-center justify-center rounded-2xl bg-primary text-sm font-semibold text-primary-foreground shadow-raised"
          animate={{ scale: active !== null ? 1.06 : 1 }}
          transition={{ type: "spring", stiffness: 400, damping: 20 }}
        >
          <span className="absolute inset-0 rounded-2xl bg-primary opacity-40 motion-safe:animate-ping" style={{ animationDuration: "2.4s" }} />
          <span className="relative">{hub.slice(0, 1)}</span>
        </motion.div>
        <div className="mt-1 h-8 text-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={cur?.label ?? "hub"}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="whitespace-nowrap text-[10px] leading-tight"
            >
              <div className="font-medium">{cur?.label ?? hub}</div>
              <div className="text-muted-foreground">{cur?.detail ?? `${list.length} integrations`}</div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {list.map((s, i) => {
        const Icon = s.icon;
        const on = active === i;
        return (
          <motion.button
            key={s.label}
            type="button"
            aria-label={`${s.label}: ${s.detail}`}
            onPointerEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            className="absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl border bg-card shadow-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            style={{ left: `${pos[i].x}%`, top: `${pos[i].y}%`, color: s.color }}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: on ? 1.15 : 1, opacity: active !== null && !on ? 0.45 : 1, y: on ? -2 : 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 22 }}
          >
            <Icon className="size-4" />
          </motion.button>
        );
      })}
    </div>
  );
}
