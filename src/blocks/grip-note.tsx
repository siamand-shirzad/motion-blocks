// Grip note: sticky notes on a corkboard, moved by the grip along their top.
// A note hangs from your pointer, so it swings with the speed you move it and
// sways to rest when you stop; it lifts while held and comes to the front.
// Flick it and it glides on, landing on the grid if one is set. Keyboard: each
// grip is a button, and the arrow keys nudge its note (Shift for bigger steps)
// within the board; moves are announced. Notes start mirrored in RTL.

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { animate, motion, useDragControls, useMotionValue, useSpring, useTransform, useVelocity } from "motion/react";
import { GripHorizontal } from "lucide-react";

import { cn } from "@/lib/cn";

export type Note = { id: string; text: string; author?: string; x: number; y: number; tone?: "warning" | 1 | 2 | 3 | 4 | 5 };

export type GripNoteProps = {
  notes?: Note[];
  /** How far a note swings while moving, 0 to 100. */
  swing?: number;
  /** Snap notes to this grid in px; 0 for free placement. */
  grid?: number;
  /** How much a held note grows, in percent. */
  lift?: number;
  label?: string;
  className?: string;
};

const DEFAULT_NOTES: Note[] = [
  { id: "n1", text: "Call supplier about Thursday delivery", author: "Nina", x: 16, y: 20, tone: "warning" },
  { id: "n2", text: "Kickoff moved to Tuesday 10:00", author: "Raj", x: 108, y: 86, tone: 2 },
  { id: "n3", text: "Order more A4 paper + toner", author: "Leo", x: 196, y: 18, tone: 4 },
];

const SIZE = 112;

function NoteCard({
  note,
  board,
  sign,
  boardWidth,
  swing,
  grid,
  lift,
  z,
  onRaise,
  onMoved,
}: {
  note: Note;
  board: RefObject<HTMLDivElement | null>;
  sign: number;
  boardWidth: number;
  swing: number;
  grid: number;
  lift: number;
  z: number;
  onRaise: () => void;
  onMoved: (text: string) => void;
}) {
  const controls = useDragControls();
  const x = useMotionValue(sign === 1 ? note.x : boardWidth - SIZE - note.x);
  const y = useMotionValue(note.y);
  // The note hangs from the grip: sideways speed becomes a springy swing.
  const vx = useVelocity(x);
  const swingTo = useTransform(vx, (v) => Math.max(-1, Math.min(1, v / 900)) * swing * 0.2);
  const rotate = useSpring(swingTo, { stiffness: 180, damping: 9 });
  const [held, setHeld] = useState(false);
  const tone = note.tone === "warning" || !note.tone ? "var(--warning)" : `var(--chart-${note.tone})`;
  const snap = (v: number) => (grid > 0 ? Math.round(v / grid) * grid : v);

  const nudge = (dx: number, dy: number) => {
    const el = board.current;
    if (!el) return;
    const maxX = el.clientWidth - SIZE;
    const maxY = el.clientHeight - SIZE;
    const nx = Math.max(0, Math.min(maxX, snap(x.get() + dx)));
    const ny = Math.max(0, Math.min(maxY, snap(y.get() + dy)));
    animate(x, nx, { type: "spring", stiffness: 400, damping: 30 });
    animate(y, ny, { type: "spring", stiffness: 400, damping: 30 });
    onMoved(`${note.text} moved`);
  };

  return (
    <motion.div
      drag
      dragControls={controls}
      dragListener={false}
      dragConstraints={board}
      dragElastic={0.08}
      dragTransition={{ power: 0.25, timeConstant: 220, modifyTarget: snap, bounceStiffness: 400, bounceDamping: 24 }}
      onDragStart={() => {
        setHeld(true);
        onRaise();
      }}
      onDragEnd={() => setHeld(false)}
      animate={{ scale: held ? 1 + lift / 100 : 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 26 }}
      style={{
        x,
        y,
        rotate,
        zIndex: z,
        width: SIZE,
        height: SIZE,
        transformOrigin: "50% 8px",
        background: `color-mix(in oklch, ${tone} 30%, var(--card))`,
        borderColor: `color-mix(in oklch, ${tone} 45%, var(--border))`,
      }}
      className={cn("absolute left-0 top-0 flex flex-col rounded-md border", held ? "shadow-raised" : "shadow-card")}
    >
      <button
        type="button"
        aria-label={`Move note: ${note.text}`}
        onPointerDown={(e) => {
          e.preventDefault();
          onRaise();
          controls.start(e);
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 48 : Math.max(grid, 12);
          const keys: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
          const d = keys[e.key];
          if (!d) return;
          e.preventDefault();
          onRaise();
          nudge(d[0], d[1]);
        }}
        className="flex h-8 w-full shrink-0 cursor-grab touch-none items-center justify-center rounded-t-md active:cursor-grabbing focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        style={{ color: `color-mix(in oklch, ${tone} 60%, var(--foreground))` }}
      >
        <GripHorizontal className="size-4" />
      </button>
      <p className="flex-1 px-2.5 text-xs font-medium leading-snug">{note.text}</p>
      {note.author && <p className="px-2.5 pb-2 text-[10px] text-muted-foreground">— {note.author}</p>}
    </motion.div>
  );
}

export function GripNote({ notes = DEFAULT_NOTES, swing = 50, grid = 0, lift = 4, label = "Team board", className }: GripNoteProps) {
  const board = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState(() => notes.map((n) => n.id));
  const [layout, setLayout] = useState<{ sign: number; width: number } | null>(null);
  const [announce, setAnnounce] = useState("");
  useLayoutEffect(() => {
    const el = board.current;
    if (el) setLayout({ sign: getComputedStyle(el).direction === "rtl" ? -1 : 1, width: el.clientWidth });
  }, []);

  const raise = (id: string) => setOrder((o) => (o[o.length - 1] === id ? o : [...o.filter((x) => x !== id), id]));

  return (
    <div
      ref={board}
      role="group"
      aria-label={label}
      className={cn("relative h-56 w-80 overflow-hidden rounded-2xl border bg-muted", className)}
      style={{ backgroundImage: "radial-gradient(var(--border) 1px, transparent 1.2px)", backgroundSize: "16px 16px" }}
    >
      {layout &&
        notes.map((note) => (
          <NoteCard
            key={note.id}
            note={note}
            board={board}
            sign={layout.sign}
            boardWidth={layout.width}
            swing={swing}
            grid={grid}
            lift={lift}
            z={order.indexOf(note.id) + 1}
            onRaise={() => raise(note.id)}
            onMoved={setAnnounce}
          />
        ))}
      <p className="sr-only" aria-live="polite">{announce}</p>
    </div>
  );
}
