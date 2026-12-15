// Crumple: a pile of sticky notes beside a wastebasket. Drag the top note
// toward the basket and it crumples as it travels: its outline buckles into a
// jagged ball, creases appear and the writing fades. The basket lid lifts when
// the ball is close; let go there and it drops in. Let go anywhere else and the
// note smooths itself flat again. Undo brings the last note back. From the
// keyboard, focus a note and press Delete (or use the Discard button); the
// basket position is measured, so the gesture works the same in RTL.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type MotionValue, useReducedMotion } from "motion/react";
import { RotateCcw, Trash } from "lucide-react";

import { cn } from "@/lib/cn";

export type CrumpleNote = { id: string; title: string; body: string; tone?: 1 | 2 | 3 | 4 | 5 };

export type CrumpleProps = {
  notes?: CrumpleNote[];
  /** Number of points on the crumpled outline; more means a finer, crinklier ball. */
  wrinkles?: number;
  /** How small the ball gets, 0 to 100. */
  squash?: number;
  /** How lively a released note springs back, 0 to 100. */
  bounce?: number;
  onDiscard?: (note: CrumpleNote) => void;
  className?: string;
};

const DEFAULT_NOTES: CrumpleNote[] = [
  { id: "n1", title: "Offsite ideas", body: "Kayaking? Cabin near Lake Tahoe. Ask Priya about dates.", tone: 3 },
  { id: "n2", title: "Pitch deck v2", body: "Swap slide 4 and 6. Shorter intro, bigger numbers.", tone: 2 },
  { id: "n3", title: "Groceries", body: "Oat milk, limes, sourdough, coffee beans.", tone: 4 },
  { id: "n4", title: "Call back", body: "Marcus re: the venue deposit before Friday.", tone: 1 },
];

const NOTE = 144;
const DROP_AT = 0.78;

/** A cheap deterministic hash so each outline crumples the same way every time. */
const jitter = (i: number, salt: number) => {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Points around the square's edge (flat) and a jagged ball (crumpled), in percent. */
function outlines(n: number, salt: number) {
  const flat: [number, number][] = [];
  const ball: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = i / n;
    // Walk the perimeter: top, right, bottom, left.
    const side = Math.floor(t * 4);
    const u = t * 4 - side;
    const p: [number, number] = side === 0 ? [u * 100, 0] : side === 1 ? [100, u * 100] : side === 2 ? [100 - u * 100, 100] : [0, 100 - u * 100];
    flat.push(p);
    const angle = Math.atan2(p[1] - 50, p[0] - 50);
    const r = 26 + jitter(i, salt) * 14 - (i % 2) * 6;
    ball.push([50 + Math.cos(angle) * r, 50 + Math.sin(angle) * r]);
  }
  return { flat, ball };
}

function Note({ note, top, crumple, wrinkles, squash }: { note: CrumpleNote; top: boolean; crumple: MotionValue<number>; wrinkles: number; squash: number }) {
  const salt = note.id.length * 7 + note.title.charCodeAt(0);
  const { flat, ball } = useMemo(() => outlines(Math.max(12, Math.round(wrinkles / 4) * 4), salt), [wrinkles, salt]);
  const clipPath = useTransform(crumple, (f) => {
    if (!top || f <= 0.001) return "none";
    const pts = flat.map(([x, y], i) => `${(x + (ball[i][0] - x) * f).toFixed(2)}% ${(y + (ball[i][1] - y) * f).toFixed(2)}%`);
    return `polygon(${pts.join(",")})`;
  });
  const scale = useTransform(crumple, (f) => (top ? 1 - f * (0.25 + squash / 400) : 1));
  const rotate = useTransform(crumple, (f) => (top ? f * 50 : 0));
  const textOpacity = useTransform(crumple, [0, 0.55], [1, 0]);
  const creaseOpacity = useTransform(crumple, [0.1, 0.7], [0, 0.9]);

  return (
    <motion.div className="absolute inset-0 rounded-md p-3 shadow-raised" style={{ clipPath, scale, rotate, background: `color-mix(in oklch, var(--chart-${note.tone ?? 3}) 28%, var(--card))` }}>
      <motion.div style={{ opacity: top ? textOpacity : 1 }}>
        <p className="text-sm font-semibold">{note.title}</p>
        <p className="mt-1 text-xs leading-snug text-foreground/75">{note.body}</p>
      </motion.div>
      {top && (
        <motion.svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full" style={{ opacity: creaseOpacity }}>
          {Array.from({ length: 9 }, (_, i) => {
            const x1 = 20 + jitter(i, salt + 1) * 60;
            const y1 = 20 + jitter(i, salt + 2) * 60;
            const a = jitter(i, salt + 3) * Math.PI * 2;
            const len = 10 + jitter(i, salt + 4) * 22;
            return <path key={i} d={`M${x1} ${y1} l${Math.cos(a) * len} ${Math.sin(a) * len} l${Math.cos(a + 0.9) * len * 0.5} ${Math.sin(a + 0.9) * len * 0.5}`} fill="none" stroke="oklch(0 0 0 / 0.22)" strokeWidth={0.8} />;
          })}
        </motion.svg>
      )}
    </motion.div>
  );
}

export function Crumple({ notes = DEFAULT_NOTES, wrinkles = 32, squash = 50, bounce = 40, onDiscard, className }: CrumpleProps) {
  const [binned, setBinned] = useState<string[]>([]);
  const pile = notes.filter((n) => !binned.includes(n.id));
  const topNote = pile[0];

  // Imperative animations ignore MotionConfig, so honour reduced motion here: jump instead of animating.
  const reduce = useReducedMotion();
  const motionOr = <T,>(o: T) => (reduce ? { type: false as const } : o);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const crumple = useMotionValue(0);
  const lid = useTransform(crumple, [0.45, DROP_AT], [0, -28]);
  const binScale = useTransform(crumple, [0.45, DROP_AT], [1, 1.12]);

  const noteRef = useRef<HTMLDivElement>(null);
  const binRef = useRef<HTMLDivElement>(null);
  const toBin = useRef({ x: 200, y: 0 });
  const busy = useRef(false);
  const measure = () => {
    const a = noteRef.current?.getBoundingClientRect();
    const b = binRef.current?.getBoundingClientRect();
    if (!a || !b) return;
    toBin.current = { x: b.left + b.width / 2 - (a.left + a.width / 2) + x.get(), y: b.top + b.height / 2 - (a.top + a.height / 2) + y.get() };
  };
  const progressAt = (px: number, py: number) => {
    const v = toBin.current;
    const len2 = v.x * v.x + v.y * v.y || 1;
    return Math.min(1, Math.max(0, (px * v.x + py * v.y) / len2));
  };

  const spring = { type: "spring" as const, stiffness: 380, damping: 30 - bounce * 0.2 };
  const discard = () => {
    if (!topNote || busy.current) return;
    busy.current = true;
    measure();
    const note = topNote;
    const t = { type: "spring" as const, stiffness: 260, damping: 24 };
    animate(crumple, 1, motionOr({ duration: 0.35, ease: "easeOut" }));
    animate(x, toBin.current.x, motionOr(t));
    animate(y, [y.get(), Math.min(y.get(), toBin.current.y) - 40, toBin.current.y], motionOr({ duration: 0.5, ease: "easeInOut" })).then(() => {
      setBinned((b) => [...b, note.id]);
      onDiscard?.(note);
      x.set(0);
      y.set(0);
      crumple.set(0);
      busy.current = false;
    });
  };
  const restore = () => {
    if (busy.current) return;
    setBinned((b) => b.slice(0, -1));
    crumple.set(1);
    x.set(toBin.current.x);
    y.set(toBin.current.y);
    animate(x, 0, motionOr(spring));
    animate(y, 0, motionOr(spring));
    animate(crumple, 0, motionOr({ type: "spring", stiffness: 160, damping: 18 }));
  };
  useEffect(() => () => [x, y, crumple].forEach((m) => m.stop()), [x, y, crumple]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      discard();
    }
  };

  const ghost = "flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div className="flex items-end gap-10">
        <div className="relative" style={{ width: NOTE, height: NOTE }}>
          {pile.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">All clear</div>
          )}
          {pile.slice(0, 3).reverse().map((note, i, arr) => {
            const isTop = i === arr.length - 1;
            const depth = arr.length - 1 - i;
            return isTop ? (
              <motion.div
                key={note.id}
                ref={noteRef}
                tabIndex={0}
                role="group"
                aria-roledescription="note"
                aria-label={`${note.title}. Press Delete to throw away.`}
                onKeyDown={onKeyDown}
                drag
                dragMomentum={false}
                onDragStart={measure}
                onDrag={() => crumple.set(progressAt(x.get(), y.get()))}
                onDragEnd={() => {
                  if (crumple.get() >= DROP_AT) discard();
                  else {
                    animate(x, 0, motionOr(spring));
                    animate(y, 0, motionOr(spring));
                    animate(crumple, 0, motionOr({ type: "spring", stiffness: 200, damping: 16 + (100 - bounce) * 0.1 }));
                  }
                }}
                initial={{ scale: 0.96 }}
                animate={{ scale: 1 }}
                style={{ x, y, zIndex: 3 }}
                className="absolute inset-0 cursor-grab touch-none rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
              >
                <Note note={note} top crumple={crumple} wrinkles={wrinkles} squash={squash} />
              </motion.div>
            ) : (
              <motion.div key={note.id} className="absolute inset-0" animate={{ rotate: depth * (depth % 2 ? -4 : 3), y: depth * 3 }} transition={spring}>
                <Note note={note} top={false} crumple={crumple} wrinkles={wrinkles} squash={squash} />
              </motion.div>
            );
          })}
        </div>

        <motion.div ref={binRef} style={{ scale: binScale }} className="relative flex size-16 flex-col items-center justify-end text-muted-foreground" aria-hidden>
          <motion.div style={{ rotate: lid, originX: 0.1, originY: 1 }} className="h-1.5 w-12 rounded-full bg-muted-foreground/70" />
          <div className="mt-0.5 flex h-12 w-10 items-center justify-center rounded-b-lg border-2 border-t-0 border-muted-foreground/70">
            <AnimatePresence mode="popLayout">
              <motion.span key={binned.length} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="absolute bottom-2 text-xs font-semibold tabular-nums text-foreground">
                {binned.length || ""}
              </motion.span>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" onClick={discard} disabled={!topNote} className={ghost}><Trash className="size-3.5" aria-hidden /> Discard</button>
        <button type="button" onClick={restore} disabled={binned.length === 0} className={ghost}><RotateCcw className="size-3.5" aria-hidden /> Undo</button>
      </div>
      <span className="sr-only" aria-live="polite">{binned.length ? `${notes.find((n) => n.id === binned[binned.length - 1])?.title} moved to trash` : ""}</span>
    </div>
  );
}
