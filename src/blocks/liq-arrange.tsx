// Liquid arrange: a list you reorder by dragging its grip. The row in your hand
// stretches along the direction it moves and squashes back when it slows, like
// a drop of liquid, while the rows around it flow out of the way on springs.
// Keyboard: focus a grip and press ↑ / ↓ to move that row; each move is
// announced through a polite live region. Dragging is vertical, so it reads the
// same in LTR and RTL.

import { useEffect, useRef, useState } from "react";
import { Reorder, useDragControls, useMotionValue, useSpring, useTransform, useVelocity } from "motion/react";
import { GripVertical } from "lucide-react";

import { cn } from "@/lib/cn";

export type LiqArrangeItem = { id: string; label: string; detail?: string; tone?: 1 | 2 | 3 | 4 | 5 };

export type LiqArrangeProps = {
  items?: LiqArrangeItem[];
  defaultItems?: LiqArrangeItem[];
  onReorder?: (items: LiqArrangeItem[]) => void;
  /** How much a moving row stretches, 0 (rigid) to 100. */
  stretch?: number;
  /** How lively rows settle into place, 0 to 100. */
  bounce?: number;
  /** Corner radius of each row in px. */
  corner?: number;
  label?: string;
  className?: string;
};

const DEFAULT_ITEMS: LiqArrangeItem[] = [
  { id: "a", label: "Ship onboarding flow", detail: "Due today", tone: 1 },
  { id: "b", label: "Review pricing page copy", detail: "Marketing", tone: 4 },
  { id: "c", label: "Fix checkout rounding bug", detail: "Bug · P1", tone: 5 },
  { id: "d", label: "Plan Q3 roadmap review", detail: "Thursday", tone: 2 },
];

function Row({
  item,
  index,
  count,
  onMove,
  stretch,
  bounce,
  corner,
  claimFocus,
}: {
  claimFocus: (id: string) => boolean;
  item: LiqArrangeItem;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  stretch: number;
  bounce: number;
  corner: number;
}) {
  const controls = useDragControls();
  const grip = useRef<HTMLButtonElement>(null);
  // A keyboard move re-inserts this row; put focus back on its grip.
  useEffect(() => {
    if (claimFocus(item.id)) grip.current?.focus();
  }, [index, item.id, claimFocus]);
  const y = useMotionValue(0);
  // Speed of the row turns into stretch: fast = long and thin, still = round.
  const velocity = useVelocity(y);
  const amount = useSpring(
    useTransform(velocity, (v) => Math.min(1, Math.abs(v) / 2200) * (stretch / 100) * 0.3),
    { stiffness: 420, damping: 18 },
  );
  const scaleY = useTransform(amount, (a) => 1 + a);
  const scaleX = useTransform(amount, (a) => 1 - a * 0.45);
  const [dragging, setDragging] = useState(false);

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      style={{ y, scaleX, scaleY, borderRadius: corner }}
      transition={{ type: "spring", stiffness: 520, damping: Math.max(12, 42 - bounce * 0.3) }}
      className={cn(
        "relative flex items-center gap-2 border bg-card py-1.5 pe-3 ps-1 transition-shadow",
        dragging ? "z-10 shadow-raised" : "shadow-card",
      )}
    >
      <button
        ref={grip}
        type="button"
        aria-label={`Move ${item.label}, position ${index + 1} of ${count}`}
        onPointerDown={(e) => {
          e.preventDefault();
          controls.start(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" && index > 0) {
            e.preventDefault();
            onMove(index, index - 1);
          } else if (e.key === "ArrowDown" && index < count - 1) {
            e.preventDefault();
            onMove(index, index + 1);
          }
        }}
        className="flex size-10 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-muted-foreground hover:bg-muted active:cursor-grabbing focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <GripVertical className="size-4" />
      </button>
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: `var(--chart-${item.tone ?? 1})` }} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">{item.label}</span>
        {item.detail && <span className="truncate text-xs text-muted-foreground">{item.detail}</span>}
      </span>
      <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">{index + 1}</span>
    </Reorder.Item>
  );
}

export function LiqArrange({
  items: controlled,
  defaultItems = DEFAULT_ITEMS,
  onReorder,
  stretch = 60,
  bounce = 45,
  corner = 14,
  label = "Priorities",
  className,
}: LiqArrangeProps) {
  const [inner, setInner] = useState(defaultItems);
  const items = controlled ?? inner;
  const [announce, setAnnounce] = useState("");
  const pending = useRef<string | null>(null);
  const [claimFocus] = useState(() => (id: string) => {
    if (pending.current !== id) return false;
    pending.current = null;
    return true;
  });

  const update = (next: LiqArrangeItem[]) => {
    setInner(next);
    onReorder?.(next);
  };
  const move = (from: number, to: number) => {
    const next = items.slice();
    const [it] = next.splice(from, 1);
    pending.current = it.id;
    next.splice(to, 0, it);
    update(next);
    setAnnounce(`${it.label} moved to position ${to + 1} of ${next.length}`);
  };

  return (
    <div className={cn("w-72", className)}>
      <Reorder.Group axis="y" values={items} onReorder={update} aria-label={label} className="flex flex-col gap-2">
        {items.map((item, i) => (
          <Row key={item.id} item={item} index={i} count={items.length} onMove={move} stretch={stretch} bounce={bounce} corner={corner} claimFocus={claimFocus} />
        ))}
      </Reorder.Group>
      <p className="sr-only" aria-live="polite">{announce}</p>
    </div>
  );
}
