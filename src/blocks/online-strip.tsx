// Online strip: the colleagues who are around right now, as a row of avatars with
// presence dots (online, away, busy). The avatars sit slightly overlapped; the
// hovered one lifts and its neighbours part like a dock. A hover card opens
// above it after a short delay with name, role, status, local time and a
// Message button, and stays open while the pointer is over the card. Past
// `max` people the rest collapse into a "+N" chip. Online people are sorted
// first and a green count sits at the start.
//
// Accessibility: each avatar is a button; the hover card also opens on focus
// and closes with Escape. Presence is spelled out in the accessible name.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MessageCircle } from "lucide-react";

import { cn } from "@/lib/cn";

export type Presence = "online" | "away" | "busy";
export type Colleague = { id: string; name: string; role?: string; presence: Presence; /** IANA time zone, for the local time line. */ timeZone?: string; note?: string };

export type OnlineStripProps = {
  people?: Colleague[];
  /** Avatars before collapsing into +N. */
  max?: number;
  /** Avatar diameter in px. */
  size?: number;
  /** Delay before the hover card opens, in ms. */
  delay?: number;
  onMessage?: (person: Colleague) => void;
  className?: string;
};

const DOT: Record<Presence, string> = { online: "bg-success", away: "bg-warning", busy: "bg-destructive" };
const LABEL: Record<Presence, string> = { online: "Online", away: "Away", busy: "Do not disturb" };
const TONES = ["bg-chart-1/25", "bg-chart-2/30", "bg-chart-3/30", "bg-chart-4/25", "bg-chart-5/25"];
const tone = (id: string) => TONES[Array.from(id).reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];
const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

export function OnlineStrip({ people = [], max = 6, size = 40, delay = 180, onMessage, className }: OnlineStripProps) {
  const [active, setActive] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null); // card currently open
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const order: Record<Presence, number> = { online: 0, busy: 1, away: 2 };
  const sorted = [...people].sort((a, b) => order[a.presence] - order[b.presence]);
  const shown = sorted.slice(0, max);
  const rest = sorted.length - shown.length;
  const onlineCount = people.filter((p) => p.presence === "online").length;

  const enter = (id: string) => {
    window.clearTimeout(timer.current);
    setActive(id);
    timer.current = window.setTimeout(() => setPinned(id), pinned ? 0 : delay);
  };
  const leave = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setActive(null);
      setPinned(null);
    }, 120);
  };

  const idx = shown.findIndex((p) => p.id === active);
  const time = (tz?: string) => {
    try {
      return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date());
    } catch {
      return "";
    }
  };

  return (
    <div className={cn("inline-flex items-center gap-3 rounded-full border bg-card py-1.5 pe-3 ps-3 shadow-card", className)} onKeyDown={(e) => e.key === "Escape" && (setActive(null), setPinned(null))}>
      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full rounded-full bg-success opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-success" />
        </span>
        <span className="tabular-nums">{onlineCount}</span> online
      </span>

      <ul className="flex items-center" role="list">
        {shown.map((p, i) => {
          const d = idx < 0 ? 0 : i - idx;
          // Neighbours of the hovered avatar part to make room for the lift.
          const shift = d === 0 ? 0 : Math.sign(d) * Math.max(0, 7 - Math.abs(d) * 3);
          return (
            <motion.li
              key={p.id}
              className={cn("relative", i > 0 && "-ms-2")}
              animate={{ x: shift, y: d === 0 && idx >= 0 ? -3 : 0, scale: d === 0 && idx >= 0 ? 1.12 : 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 28 }}
              style={{ zIndex: active === p.id ? 20 : shown.length - i }}
              onMouseEnter={() => enter(p.id)}
              onMouseLeave={leave}
            >
              <button
                type="button"
                aria-label={`${p.name}, ${LABEL[p.presence]}${p.role ? `, ${p.role}` : ""}`}
                onFocus={() => enter(p.id)}
                onBlur={leave}
                style={{ width: size, height: size, fontSize: size * 0.35 }}
                className={cn("relative flex items-center justify-center rounded-full font-semibold text-foreground ring-2 ring-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring", tone(p.id), p.presence === "away" && "opacity-80")}
              >
                {initials(p.name)}
                <span className={cn("absolute bottom-0 end-0 size-3 rounded-full ring-2 ring-card", DOT[p.presence])} />
              </button>

              <AnimatePresence>
                {pinned === p.id && (
                  <motion.div
                    role="tooltip"
                    initial={{ opacity: 0, y: 8, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 520, damping: 32 }}
                    onMouseEnter={() => (window.clearTimeout(timer.current), setActive(p.id))}
                    onMouseLeave={leave}
                    className="absolute bottom-full start-1/2 z-30 mb-3 w-56 -translate-x-1/2 rounded-2xl border bg-popover p-3 text-popover-foreground shadow-raised rtl:translate-x-1/2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={cn("relative flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold", tone(p.id))}>
                        {initials(p.name)}
                        <span className={cn("absolute bottom-0 end-0 size-3 rounded-full ring-2 ring-popover", DOT[p.presence])} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold leading-tight">{p.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{p.role}</p>
                      </div>
                    </div>
                    <p className="mt-2 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", DOT[p.presence])} />{LABEL[p.presence]}</span>
                      {p.timeZone && <span className="tabular-nums text-muted-foreground">{time(p.timeZone)} local</span>}
                    </p>
                    {p.note && <p className="mt-1.5 rounded-lg bg-muted px-2 py-1 text-xs text-muted-foreground">{p.note}</p>}
                    <button
                      type="button"
                      onClick={() => onMessage?.(p)}
                      className="mt-2.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-primary text-xs font-medium text-primary-foreground transition-transform active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <MessageCircle className="size-3.5" /> Message
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
        {rest > 0 && (
          <li className="-ms-2">
            <span style={{ width: size, height: size }} className="flex items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground ring-2 ring-card">+{rest}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
