// Edge back: the iOS back gesture. A screen slides in over a list; drag from
// the leading edge (the left in LTR, the right in RTL) and the screen follows
// your finger while the list underneath scales up. Let go past a third of the
// width, or with a flick, and it completes; otherwise it springs shut. A Back
// button does the same for the keyboard. The gesture locks to the horizontal
// axis, so a vertical drag does not start it. Reduced motion pops with no slide.

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { ChevronLeft } from "lucide-react";

import { cn } from "@/lib/cn";

export type EdgePage = { id: string; from: string; subject: string; body: string };

export type EdgeBackProps = {
  pages?: EdgePage[];
  /** How firmly the screen settles, 0 (loose) to 100. */
  stiffness?: number;
  className?: string;
};

const PAGES: EdgePage[] = [
  { id: "m1", from: "Maya Chen", subject: "Delivery window", body: "Harbor Lofts can take the boards Thursday after 2. I'll hold dock 2." },
  { id: "m2", from: "Jonas Berg", subject: "Quote 60 mm studs", body: "They accepted the revised price. Send the order before noon so it makes Friday's truck." },
  { id: "m3", from: "Accounts", subject: "Invoice 2033", body: "Linden Street is 12 days past due. A reminder goes out this afternoon unless you say otherwise." },
];

export function EdgeBack({ pages = PAGES, stiffness = 70, className }: EdgeBackProps) {
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<EdgePage | null>(null);
  const [msg, setMsg] = useState("");
  const x = useMotionValue(0);
  const flight = useRef<{ stop: () => void } | null>(null);
  const drag = useRef<{ id: number; sx: number; sy: number; rtl: boolean; locked: boolean | null; lastX: number; lastT: number; vx: number } | null>(null);
  const under = useTransform(x, (v) => 0.94 + Math.min(0.06, Math.abs(v) / 1400));

  const metrics = () => {
    const el = root.current;
    const width = el?.clientWidth ?? 1;
    const rtl = el ? getComputedStyle(el).direction === "rtl" : false;
    return { width, rtl, sign: rtl ? -1 : 1 };
  };
  const pop = (rtl: boolean, width: number) => {
    const target = (rtl ? -1 : 1) * width;
    if (reduced) {
      x.set(0);
      setPage(null);
      setMsg("Back to Inbox");
      return;
    }
    flight.current?.stop();
    flight.current = animate(x, target, {
      type: "spring",
      stiffness: 280 + stiffness * 4,
      damping: 34,
      onComplete: () => {
        x.set(0);
        setPage(null);
        setMsg("Back to Inbox");
      },
    });
  };
  const settle = () => {
    const g = drag.current;
    drag.current = null;
    if (!g || !page) return;
    const { width, rtl } = metrics();
    const travel = rtl ? -x.get() : x.get();
    const flicked = rtl ? g.vx < -0.55 : g.vx > 0.55;
    if (travel > width * 0.33 || flicked) pop(rtl, width);
    else {
      flight.current?.stop();
      flight.current = animate(x, 0, { type: "spring", stiffness: 420, damping: 36 });
    }
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!page || e.button !== 0) return;
    const el = root.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const rtl = getComputedStyle(el).direction === "rtl";
    const fromEdge = rtl ? r.right - e.clientX : e.clientX - r.left;
    if (fromEdge < 0 || fromEdge > 28) return;
    flight.current?.stop();
    drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, rtl, locked: null, lastX: e.clientX, lastT: e.timeStamp, vx: 0 };
    el.setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.sx;
    const dy = e.clientY - g.sy;
    if (g.locked === null && Math.hypot(dx, dy) > 6) g.locked = Math.abs(dx) > Math.abs(dy);
    if (!g.locked) return;
    const { width } = metrics();
    const raw = g.rtl ? Math.min(0, dx) : Math.max(0, dx);
    x.set(Math.max(-width, Math.min(width, raw)));
    const dt = Math.max(8, e.timeStamp - g.lastT);
    g.vx = (e.clientX - g.lastX) / dt;
    g.lastX = e.clientX;
    g.lastT = e.timeStamp;
  };

  return (
    <div className={cn("mx-auto w-full max-w-[280px]", className)}>
      <div
        ref={root}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={settle}
        onPointerCancel={settle}
        className="relative h-[420px] overflow-hidden rounded-[28px] border bg-muted shadow-card"
      >
        <motion.div style={{ scale: page ? under : 1 }} className="absolute inset-0 flex flex-col bg-background p-3 pt-4">
          <p className="px-1 text-sm font-semibold">Inbox</p>
          <ul className="mt-2 flex flex-col">
            {pages.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    x.set(0);
                    setPage(item);
                    setMsg(item.subject);
                  }}
                  className="flex w-full flex-col gap-0.5 rounded-xl px-2 py-2.5 text-start hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <span className="text-xs font-semibold">{item.from}</span>
                  <span className="truncate text-xs text-muted-foreground">{item.subject}</span>
                </button>
              </li>
            ))}
          </ul>
        </motion.div>
        {page && (
          <motion.div style={{ x }} className="absolute inset-0 flex flex-col bg-card shadow-raised">
            <div className="flex items-center gap-1 border-b px-2 py-2">
              <button
                type="button"
                onClick={() => {
                  const { rtl, width } = metrics();
                  pop(rtl, width);
                }}
                className="flex h-9 items-center gap-0.5 rounded-lg px-1 text-sm font-medium text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <ChevronLeft className="size-4 rtl:-scale-x-100" />
                Inbox
              </button>
            </div>
            <div className="flex flex-col gap-1 px-4 py-3">
              <h3 className="text-base font-semibold">{page.subject}</h3>
              <p className="text-xs text-muted-foreground">{page.from}</p>
              <p className="mt-3 text-sm leading-6">{page.body}</p>
            </div>
            <p className="mt-auto px-4 pb-4 text-[11px] text-muted-foreground">Drag in from the screen’s leading edge to go back.</p>
          </motion.div>
        )}
      </div>
      <p role="status" className="sr-only">{msg}</p>
    </div>
  );
}
