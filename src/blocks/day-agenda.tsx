// Day agenda: a one-day timeline with hour rows, events placed by their start
// and end, and a live "now" line. Overlapping events share the width: events
// that collide are grouped into a cluster and packed into side-by-side lanes.
// Past events fade, the current one gets a ring. Press an event to expand its
// details below the timeline; the now line ticks every 30 seconds (or follows
// the `now` prop) and "Now" scrolls it back into view.
//
// Accessibility: every event is a button with its time range in the label,
// and the timeline is a list ordered by start time in the DOM.

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Clock, MapPin } from "lucide-react";

import { cn } from "@/lib/cn";

export type AgendaEvent = {
  id: string;
  title: string;
  /** 24h "HH:MM". */
  start: string;
  end: string;
  place?: string;
  tone?: 1 | 2 | 3 | 4 | 5;
};

export type DayAgendaProps = {
  events?: AgendaEvent[];
  /** Override the clock (e.g. for demos). Defaults to real time. */
  now?: Date;
  startHour?: number;
  endHour?: number;
  /** Pixels per hour. */
  hourHeight?: number;
  /** Visible height of the scroll area, in px. */
  height?: number;
  onSelect?: (event: AgendaEvent | null) => void;
  className?: string;
};

const TONES: Record<number, string> = {
  1: "bg-chart-1/15 border-chart-1 text-foreground",
  2: "bg-chart-2/20 border-chart-2 text-foreground",
  3: "bg-chart-3/20 border-chart-3 text-foreground",
  4: "bg-chart-4/15 border-chart-4 text-foreground",
  5: "bg-chart-5/15 border-chart-5 text-foreground",
};

const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const clock = (m: number) => {
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

/** Packs events into lanes inside clusters of mutually overlapping events. */
function layout(events: AgendaEvent[]) {
  const sorted = [...events].sort((a, b) => mins(a.start) - mins(b.start) || mins(b.end) - mins(a.end));
  const out = new Map<string, { lane: number; lanes: number }>();
  let cluster: { e: AgendaEvent; lane: number }[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((c) => c.lane + 1));
    cluster.forEach((c) => out.set(c.e.id, { lane: c.lane, lanes }));
    cluster = [];
  };
  for (const e of sorted) {
    if (cluster.length && mins(e.start) >= clusterEnd) flush();
    const taken = new Set(cluster.filter((c) => mins(c.e.end) > mins(e.start)).map((c) => c.lane));
    let lane = 0;
    while (taken.has(lane)) lane++;
    cluster.push({ e, lane });
    clusterEnd = Math.max(clusterEnd, mins(e.end));
  }
  flush();
  return out;
}

export function DayAgenda({ events = [], now: nowProp, startHour = 8, endHour = 18, hourHeight = 56, height = 320, onSelect, className }: DayAgendaProps) {
  const [tick, setTick] = useState(() => new Date());
  useEffect(() => {
    if (nowProp) return;
    const id = window.setInterval(() => setTick(new Date()), 30000);
    return () => window.clearInterval(id);
  }, [nowProp]);
  const now = nowProp ?? tick;
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const [selected, setSelected] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const placed = useMemo(() => layout(events), [events]);

  const top = (m: number) => ((m - startHour * 60) / 60) * hourHeight;
  const total = (endHour - startHour) * hourHeight;
  const nowVisible = nowMin >= startHour * 60 && nowMin <= endHour * 60;

  const jumpToNow = (smooth = true) => {
    const el = scroller.current;
    if (!el) return;
    const target = nowVisible ? top(nowMin) - el.clientHeight / 3 : 0;
    el.scrollTo({ top: Math.max(0, target), behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
  };
  useEffect(() => jumpToNow(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = events.find((e) => e.id === selected) ?? null;
  const select = (e: AgendaEvent | null) => {
    setSelected(e?.id ?? null);
    onSelect?.(e);
  };

  return (
    <section aria-label="Day agenda" className={cn("w-full overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      <header className="flex items-center justify-between border-b px-3 py-2">
        <div>
          <p className="text-sm font-semibold">{new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(now)}</p>
          <p className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(now)} · {events.length} events</p>
        </div>
        <button
          type="button"
          onClick={() => jumpToNow()}
          className="h-9 rounded-full bg-destructive/10 px-3 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/15 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Now
        </button>
      </header>

      <div ref={scroller} className="overflow-y-auto" style={{ height }}>
        <div className="relative ms-14 me-3" style={{ height: total + 16, paddingTop: 8 }}>
          {Array.from({ length: endHour - startHour + 1 }, (_, i) => (
            <div key={i} className="absolute inset-x-0 border-t border-dashed" style={{ top: 8 + i * hourHeight }}>
              <span className="absolute -start-14 -top-2 w-11 text-end text-[10px] tabular-nums text-muted-foreground">{clock((startHour + i) * 60).replace(":00", "")}</span>
            </div>
          ))}

          <ul className="absolute inset-0" style={{ top: 8 }}>
            {events.map((e, i) => {
              const p = placed.get(e.id) ?? { lane: 0, lanes: 1 };
              const s = mins(e.start);
              const en = mins(e.end);
              const past = en <= nowMin;
              const live = s <= nowMin && nowMin < en;
              const h = Math.max(24, ((en - s) / 60) * hourHeight - 2);
              return (
                <motion.li
                  key={e.id}
                  className="absolute"
                  style={{ top: top(s), height: h, insetInlineStart: `${(p.lane / p.lanes) * 100}%`, width: `calc(${100 / p.lanes}% - 3px)` }}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: past && selected !== e.id ? 0.55 : 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 30, delay: i * 0.04 }}
                >
                  <button
                    type="button"
                    aria-pressed={selected === e.id}
                    aria-label={`${e.title}, ${clock(s)} to ${clock(en)}${live ? ", happening now" : ""}`}
                    onClick={() => select(selected === e.id ? null : e)}
                    className={cn(
                      "flex size-full flex-col overflow-hidden rounded-lg border-s-[3px] px-2 py-1 text-start transition-[box-shadow,transform] duration-150 hover:shadow-card active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      TONES[e.tone ?? 1],
                      live && "ring-2 ring-primary/60",
                      selected === e.id && "shadow-raised",
                    )}
                  >
                    <span className="truncate text-xs font-semibold leading-tight">{e.title}</span>
                    {h > 36 && <span className="truncate text-[10px] text-muted-foreground tabular-nums">{clock(s)} – {clock(en)}</span>}
                  </button>
                </motion.li>
              );
            })}
          </ul>

          {nowVisible && (
            <motion.div
              aria-hidden
              className="pointer-events-none absolute -start-14 end-0 z-10 flex items-center"
              initial={false}
              animate={{ top: 8 + top(nowMin) }}
              transition={{ type: "spring", stiffness: 160, damping: 22 }}
            >
              <span className="w-12 pe-1 text-end text-[10px] font-semibold tabular-nums text-destructive">{clock(nowMin).replace(" ", "").toLowerCase()}</span>
              <span className="size-2 -ms-1 rounded-full bg-destructive" />
              <span className="h-px flex-1 bg-destructive" />
            </motion.div>
          )}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {pick && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 420, damping: 38 }} className="overflow-hidden border-t bg-muted/40">
            <div className="space-y-1 p-3">
              <p className="text-sm font-semibold">{pick.title}</p>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Clock className="size-3.5" />{clock(mins(pick.start))} – {clock(mins(pick.end))} · {mins(pick.end) - mins(pick.start)} min</p>
              {pick.place && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="size-3.5" />{pick.place}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
