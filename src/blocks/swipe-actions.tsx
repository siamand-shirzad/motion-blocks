// Swipe actions: iOS Mail-style rows. Swipe a row toward the start to reveal
// More, Flag and Trash, or toward the end for Unread. Buttons grow with the
// swipe; on release the row projects your flick (velocity × 0.2 s) and
// springs open or shut with the finger's velocity. Keep pulling past ~60% of
// the row and Trash stretches to fill it (with a tick), and letting go there
// deletes the row, which collapses away. Past the row's width the swipe
// rubber-bands. A new touch catches a row mid-spring; opening one row closes
// the others. Mirrors in RTL. Every action is a real button: Tab onto one
// and its side slides open, so nothing needs a swipe; Escape closes a row.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type AnimationPlaybackControls } from "motion/react";
import { Ellipsis, Flag, Mail, Trash, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type SwipeActionsProps = {
  /** Width of each action button when a row rests open, in px. */
  actionWidth?: number;
  /** Let a long swipe delete the row in one go. */
  fullSwipe?: boolean;
  /** Spring stiffness, 200–700. */
  stiffness?: number;
  /** Rubber-band resistance past the row's width, 0.2 (stiff) to 1 (loose). */
  rubber?: number;
  className?: string;
};

type Message = { id: string; from: string; subject: string; preview: string; time: string; unread: boolean; flagged: boolean };

const INBOX: Message[] = [
  { id: "m1", from: "Maya Patel", subject: "Flight change for Friday", preview: "They moved us to the 7:40, still fine?", time: "9:41", unread: true, flagged: false },
  { id: "m2", from: "Linear", subject: "3 issues assigned to you", preview: "ENG-212 Sheet detents ignore velocity…", time: "8:15", unread: true, flagged: false },
  { id: "m3", from: "Daniel Kim", subject: "Lunch on Thursday?", preview: "There's a new ramen place on Valencia", time: "Yesterday", unread: false, flagged: false },
];

const PROJECT_S = 0.2;
const FULL_AT = 0.6;

const rubberBand = (over: number, dim: number, c: number) => (1 - 1 / ((Math.abs(over) * c) / dim + 1)) * dim * Math.sign(over);

type Action = { key: string; label: string; icon: ReactNode; tone: string; run: () => void };

function Row({
  msg,
  open,
  onOpen,
  onDelete,
  onToggle,
  actionWidth,
  fullSwipe,
  stiffness,
  rubber,
}: {
  msg: Message;
  open: boolean;
  onOpen: (open: boolean) => void;
  onDelete: () => void;
  onToggle: (field: "unread" | "flagged") => void;
  actionWidth: number;
  fullSwipe: boolean;
  stiffness: number;
  rubber: number;
}) {
  const row = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0); // logical: negative reveals trailing (end) actions
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(300);
  const [sign, setSign] = useState(1);
  const [reveal, setReveal] = useState(0);
  const [over, setOver] = useState(false);
  const physicalX = useTransform(x, (v) => v * sign);

  const leading: Action[] = [{ key: "unread", label: msg.unread ? "Read" : "Unread", icon: <Mail className="size-4" />, tone: "bg-primary text-primary-foreground", run: () => onToggle("unread") }];
  const trailing: Action[] = [
    { key: "more", label: "More", icon: <Ellipsis className="size-4" />, tone: "bg-muted-foreground text-background", run: () => undefined },
    { key: "flag", label: msg.flagged ? "Unflag" : "Flag", icon: <Flag className="size-4" />, tone: "bg-warning text-foreground", run: () => onToggle("flagged") },
    { key: "trash", label: "Trash", icon: <Trash className="size-4" />, tone: "bg-destructive text-primary-foreground", run: onDelete },
  ];
  const restTrail = -trailing.length * actionWidth;
  const restLead = leading.length * actionWidth;

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    setSign(getComputedStyle(el).direction === "rtl" ? -1 : 1);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useMotionValueEvent(x, "change", (v) => {
    setReveal(v);
    const isOver = fullSwipe && v < -width * FULL_AT;
    if (isOver !== over) {
      setOver(isOver);
      if (isOver) navigator.vibrate?.(6);
    }
  });

  const spring = (velocity = 0) => (reduce ? { type: "spring" as const, stiffness: 500, damping: 50 } : { type: "spring" as const, stiffness, damping: 36, velocity });
  const to = (target: number, velocity = 0) => {
    anim.current?.stop();
    anim.current = animate(x, target, spring(velocity));
  };

  const selfClosed = useRef(false);
  // Close when another row opens (or Escape).
  useEffect(() => {
    if (selfClosed.current) selfClosed.current = false; // this row already launched its own close spring
    else if (!open && x.get() !== 0 && !drag.current) to(0);
    // to() is recreated each render; only the open flag matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => () => anim.current?.stop(), []);

  const drag = useRef<{ id: number; sx: number; sy: number; from: number; axis: "x" | "y" | null } | null>(null);
  const deleting = useRef(false);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (deleting.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    anim.current?.stop();
    drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, from: x.get(), axis: null };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = (e.clientX - d.sx) * sign;
    const dy = e.clientY - d.sy;
    if (!d.axis) {
      if (Math.hypot(dx, dy) < 6) return;
      d.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (d.axis === "x") {
        e.currentTarget.setPointerCapture(e.pointerId);
        onOpen(true);
      }
    }
    if (d.axis !== "x") return;
    const raw = d.from + dx;
    const lo = fullSwipe ? -width : restTrail;
    const hi = restLead;
    x.set(raw < lo ? lo + rubberBand(raw - lo, width, rubber) : raw > hi ? hi + rubberBand(raw - hi, width, rubber) : raw);
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (d.axis !== "x") {
      if (!d.axis && x.get() !== 0) to(0); // a tap on an open row closes it
      return;
    }
    const v = x.getVelocity();
    const projected = x.get() + v * PROJECT_S;
    if (fullSwipe && (over || projected < -width * 0.85)) {
      anim.current?.stop();
      deleting.current = true; // a flying row can't be caught, so the delete always lands
      anim.current = animate(x, -width * 1.05, { ...spring(v), stiffness: 500 });
      anim.current.finished.then(onDelete);
      return;
    }
    const targets = [restTrail, 0, restLead];
    const best = targets.reduce((a, b) => (Math.abs(b - projected) < Math.abs(a - projected) ? b : a));
    if (best === 0 && open) selfClosed.current = true;
    onOpen(best !== 0);
    to(best, v);
  };

  const side = (actions: Action[], trailingSide: boolean) => {
    const shown = trailingSide ? Math.max(0, -reveal) : Math.max(0, reveal);
    return (
      <div
        className={cn("absolute inset-y-0 flex", trailingSide ? "end-0 flex-row" : "start-0 flex-row-reverse")}
        style={{ width: shown }}
      >
        {actions.map((a, i) => {
          const primary = trailingSide && i === actions.length - 1;
          return (
            <button
              key={a.key}
              type="button"
              onFocus={() => {
                onOpen(true);
                to(trailingSide ? restTrail : restLead);
              }}
              onClick={() => {
                a.run();
                onOpen(false);
                if (a.key !== "trash") to(0);
              }}
              style={{ flexGrow: over ? (primary ? 1 : 0) : 1 }}
              className={cn(
                "flex basis-0 flex-col items-center justify-center gap-0.5 overflow-hidden whitespace-nowrap text-[11px] font-medium transition-[flex-grow] duration-200 ease-out focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50",
                a.tone,
              )}
            >
              {a.icon}
              {a.label}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <motion.li
      layout
      initial={false}
      exit={{ height: 0, opacity: 0, transition: { duration: 0.25, ease: [0.3, 0, 0.2, 1] } }}
      className="relative overflow-hidden border-b border-[color-mix(in_oklab,var(--border)_80%,transparent)] last:border-b-0"
    >
      <div
        ref={row}
        className="relative"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            onOpen(false);
            to(0);
          }
        }}
      >
        {side(leading, false)}
        {side(trailing, true)}
        <motion.div
          style={{ x: physicalX }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="relative flex touch-pan-y select-none gap-3 bg-card px-4 py-2.5"
        >
          <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", msg.unread ? "bg-primary" : "bg-transparent")} aria-label={msg.unread ? "Unread" : undefined} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-semibold">{msg.from}</span>
              <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
                {msg.flagged && <Flag className="size-3 fill-warning text-warning" aria-label="Flagged" />}
                {msg.time}
              </span>
            </span>
            <span className="block truncate text-[13px]">{msg.subject}</span>
            <span className="block truncate text-xs text-muted-foreground">{msg.preview}</span>
          </span>
        </motion.div>
      </div>
    </motion.li>
  );
}

export function SwipeActions({ actionWidth = 68, fullSwipe = true, stiffness = 420, rubber = 0.55, className }: SwipeActionsProps) {
  const [mail, setMail] = useState(INBOX);
  const [openId, setOpenId] = useState<string | null>(null);
  const [lastDeleted, setLastDeleted] = useState<Message | null>(null);

  return (
    <div className={cn("w-[19rem] overflow-hidden rounded-[1.5rem] border bg-card shadow-raised", className)}>
      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <p className="text-base font-bold tracking-tight">Inbox</p>
        <AnimatePresence>
          {lastDeleted && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              onClick={() => {
                setMail((m) => [...m, lastDeleted].sort((a, b) => a.id.localeCompare(b.id)));
                setLastDeleted(null);
              }}
              className="flex h-10 items-center gap-1 rounded-full px-3 text-xs font-medium text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <Undo2 className="size-3.5" /> Undo
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <ul aria-label="Inbox" className="relative">
        <AnimatePresence initial={false}>
          {mail.map((m) => (
            <Row
              key={m.id}
              msg={m}
              open={openId === m.id}
              onOpen={(o) => setOpenId(o ? m.id : null)}
              onDelete={() => {
                setLastDeleted(m);
                setMail((all) => all.filter((x) => x.id !== m.id));
              }}
              onToggle={(field) => setMail((all) => all.map((x) => (x.id === m.id ? { ...x, [field]: !x[field] } : x)))}
              actionWidth={actionWidth}
              fullSwipe={fullSwipe}
              stiffness={stiffness}
              rubber={rubber}
            />
          ))}
        </AnimatePresence>
        {mail.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">No mail. Enjoy your day.</li>}
      </ul>
    </div>
  );
}
