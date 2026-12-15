// Workload view: one bar per teammate showing booked hours against their
// weekly capacity, split into coloured segments by project. A tick marks the
// capacity; anything past it turns into a hatched "overload" stretch with a
// warning chip that says how many hours to hand off. Hover (or focus) a row to
// dim the rest and open a breakdown card with each project's hours and share.
// Bars grow in on mount with a small stagger.
//
// Accessibility: each row is a focusable group with a full text summary as its
// accessible name; the breakdown opens on focus as well as hover.

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { TriangleAlert } from "lucide-react";

import { cn } from "@/lib/cn";

export type WorkloadSegment = { project: string; hours: number };
export type WorkloadMember = { id: string; name: string; role?: string; capacity?: number; segments: WorkloadSegment[] };

export type WorkloadViewProps = {
  members?: WorkloadMember[];
  /** Capacity used when a member has none, in hours. */
  defaultCapacity?: number;
  /** Delay between rows growing in, in ms. */
  stagger?: number;
  /** Show the hover breakdown card. */
  breakdown?: boolean;
  onSelect?: (member: WorkloadMember) => void;
  className?: string;
};

const TONES = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

const sum = (m: WorkloadMember) => m.segments.reduce((a, s) => a + s.hours, 0);

export function WorkloadView({ members = [], defaultCapacity = 40, stagger = 60, breakdown = true, onSelect, className }: WorkloadViewProps) {
  const [hover, setHover] = useState<string | null>(null);
  const projects = Array.from(new Set(members.flatMap((m) => m.segments.map((s) => s.project))));
  const toneOf = (p: string) => TONES[projects.indexOf(p) % TONES.length];
  const scale = Math.max(...members.map((m) => Math.max(sum(m), m.capacity ?? defaultCapacity)), 1) * 1.05;
  const sorted = [...members].sort((a, b) => sum(b) / (b.capacity ?? defaultCapacity) - sum(a) / (a.capacity ?? defaultCapacity));

  return (
    <div className={cn("w-full rounded-xl border bg-card p-3 shadow-card", className)}>
      <ul className="space-y-1" onMouseLeave={() => setHover(null)}>
        {sorted.map((m, i) => {
          const cap = m.capacity ?? defaultCapacity;
          const total = sum(m);
          const over = total - cap;
          const active = hover === m.id;
          const summary = `${m.name}: ${total} of ${cap} hours${over > 0 ? `, overloaded by ${over} hours` : ""}. ${m.segments.map((s) => `${s.project} ${s.hours} hours`).join(", ")}`;
          let acc = 0;
          return (
            <li key={m.id} className="relative">
              <div
                role="button"
                tabIndex={0}
                aria-label={summary}
                onMouseEnter={() => setHover(m.id)}
                onFocus={() => setHover(m.id)}
                onBlur={() => setHover(null)}
                onClick={() => onSelect?.(m)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect?.(m))}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-2 py-2 outline-none transition-[opacity,background-color] duration-200 focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  hover && !active && "opacity-45",
                  active && "bg-muted/60",
                )}
              >
                <div className="w-28 shrink-0">
                  <p className="truncate text-[13px] font-medium leading-tight">{m.name}</p>
                  {m.role && <p className="truncate text-[11px] text-muted-foreground">{m.role}</p>}
                </div>

                <div dir="ltr" className="relative h-5 min-w-0 flex-1 rounded-md bg-muted/70">
                  <div className="absolute inset-0 flex overflow-hidden rounded-md">
                    {m.segments.map((s, k) => {
                      const start = acc;
                      acc += s.hours;
                      const beyond = Math.max(0, Math.min(s.hours, acc - cap));
                      return (
                        <motion.div
                          key={s.project}
                          className={cn("relative h-full origin-left", toneOf(s.project))}
                          style={{ width: `${(s.hours / scale) * 100}%` }}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ type: "spring", stiffness: 140, damping: 22, delay: (i * stagger + k * 40) / 1000 }}
                        >
                          {k > 0 && <span className="absolute inset-y-0 start-0 w-px bg-card/70" />}
                          {beyond > 0 && start < cap + s.hours && (
                            <span
                              className="absolute inset-y-0 end-0 bg-[repeating-linear-gradient(135deg,oklch(1_0_0/0.55)_0_3px,transparent_3px_6px)]"
                              style={{ width: `${(beyond / s.hours) * 100}%` }}
                            />
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                  <div className="absolute -inset-y-1 w-0.5 rounded-full bg-foreground/70" style={{ left: `${(cap / scale) * 100}%` }} aria-hidden>
                    <span className="absolute -top-4 -translate-x-1/2 text-[9px] tabular-nums text-muted-foreground">{i === 0 ? `${cap}h` : ""}</span>
                  </div>
                </div>

                <div className="flex w-24 shrink-0 items-center justify-end gap-1.5 text-end">
                  {over > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-destructive/12 px-1.5 py-0.5 text-[11px] font-medium text-destructive">
                      <TriangleAlert className="size-3" aria-hidden />+{over}h
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted-foreground tabular-nums">{cap - total}h free</span>
                  )}
                  <span className="w-8 text-[13px] font-semibold tabular-nums">{total}h</span>
                </div>
              </div>

              <AnimatePresence>
                {breakdown && active && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ type: "spring", stiffness: 500, damping: 32 }}
                    className="pointer-events-none absolute end-2 top-full z-20 mt-0.5 w-52 rounded-xl border bg-popover p-2.5 text-popover-foreground shadow-raised"
                  >
                    <p className="mb-1.5 flex justify-between text-[11px] font-medium text-muted-foreground">
                      <span>Breakdown</span>
                      <span className="tabular-nums">{Math.round((total / cap) * 100)}% of {cap}h</span>
                    </p>
                    <ul className="space-y-1">
                      {m.segments.map((s) => (
                        <li key={s.project} className="flex items-center gap-2 text-xs">
                          <span className={cn("size-2 rounded-sm", toneOf(s.project))} />
                          <span className="min-w-0 flex-1 truncate">{s.project}</span>
                          <span className="tabular-nums text-muted-foreground">{s.hours}h</span>
                          <span className="w-8 text-end tabular-nums">{Math.round((s.hours / total) * 100)}%</span>
                        </li>
                      ))}
                    </ul>
                    {over > 0 && <p className="mt-2 border-t pt-1.5 text-[11px] text-destructive">Hand off about {over} hours to stay within capacity.</p>}
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t pt-2 ps-2">
        {projects.map((p) => (
          <span key={p} className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className={cn("size-2 rounded-sm", toneOf(p))} />
            {p}
          </span>
        ))}
      </div>
    </div>
  );
}
