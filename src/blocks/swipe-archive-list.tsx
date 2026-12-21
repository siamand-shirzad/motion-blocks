// Swipe archive list: an inbox-style list where swiping a row toward the end
// archives it with a spring glide and Undo bar, while swiping toward the start
// toggles a pin. Drag direction mirrors automatically in RTL.
// Accessibility: every row exposes real Pin and Archive buttons for keyboard
// and screen-reader users, and a polite live region announces every change.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { Archive, Pin, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type SwipeInboxItem = {
  id: string;
  sender: string;
  subject: string;
  time: string;
  pinned?: boolean;
};

export type SwipeArchiveListProps = {
  defaultItems?: SwipeInboxItem[];
  onArchive?: (item: SwipeInboxItem) => void;
  onPinToggle?: (item: SwipeInboxItem) => void;
  /** Drag distance in px required to trigger archive or pin. */
  threshold?: number;
  /** Spring liveliness, 0 (calm) to 100 (bouncy). */
  bounce?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

const SEED: SwipeInboxItem[] = [
  { id: "m1", sender: "Maya Lin", subject: "Updated motion spec for review", time: "2m" },
  { id: "m2", sender: "Omar Farah", subject: "QA notes from iOS swipe pass", time: "18m", pinned: true },
  { id: "m3", sender: "Lena Meyer", subject: "Release checklist ready", time: "1h" },
  { id: "m4", sender: "Jonas Berg", subject: "Token audit follow-up", time: "3h" },
];

export function SwipeArchiveList({
  defaultItems = SEED,
  onArchive,
  onPinToggle,
  threshold = 84,
  bounce = 28,
  corner = 18,
  sound = true,
  className,
}: SwipeArchiveListProps) {
  const reduced = useReducedMotion();
  const [items, setItems] = useState<SwipeInboxItem[]>(defaultItems);
  const [lastArchived, setLastArchived] = useState<{ item: SwipeInboxItem; index: number } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  const spring = reduced
    ? { duration: 0.08 }
    : { type: "spring" as const, stiffness: 420 + bounce * 1.4, damping: Math.max(18, 34 - bounce * 0.16) };

  const archiveItem = (id: string) => {
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) return;
    const item = items[index];
    setItems((current) => current.filter((row) => row.id !== id));
    setLastArchived({ item, index });
    setAnnouncement(`Archived ${item.subject}`);
    onArchive?.(item);
    if (sound) playSound("swipe");
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => setLastArchived(null), 4500);
  };

  const togglePin = (id: string) => {
    setItems((current) => {
      const next = current.map((row) => (row.id === id ? { ...row, pinned: !row.pinned } : row));
      const updated = next.find((row) => row.id === id);
      if (updated) {
        onPinToggle?.(updated);
        setAnnouncement(`${updated.pinned ? "Pinned" : "Unpinned"} ${updated.subject}`);
        if (sound) playSound(updated.pinned ? "toggle-on" : "toggle-off");
      }
      return [...next].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
    });
  };

  const undo = () => {
    if (!lastArchived) return;
    const { item, index } = lastArchived;
    setItems((current) => {
      const next = [...current];
      next.splice(Math.min(index, next.length), 0, item);
      return next;
    });
    setLastArchived(null);
    setAnnouncement(`Restored ${item.subject}`);
    if (sound) playSound("refresh");
  };

  const reset = () => {
    setItems(defaultItems);
    setLastArchived(null);
    setAnnouncement("Inbox restored");
    if (sound) playSound("refresh");
  };

  return (
    <div className={cn("flex w-full max-w-sm flex-col gap-2.5", className)}>
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-medium text-muted-foreground">
          {items.length} message{items.length === 1 ? "" : "s"} · swipe rows
        </span>
        {items.length < defaultItems.length ? (
          <button
            type="button"
            onClick={reset}
            className="flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <RotateCcw className="size-3" />
            Reset
          </button>
        ) : null}
      </div>

      <div
        style={{ borderRadius: corner }}
        className="overflow-hidden border bg-card shadow-card"
      >
        <AnimatePresence initial={false}>
          {items.length ? (
            items.map((item) => (
              <SwipeRow
                key={item.id}
                item={item}
                threshold={threshold}
                spring={spring}
                reduced={Boolean(reduced)}
                onArchive={() => archiveItem(item.id)}
                onPin={() => togglePin(item.id)}
              />
            ))
          ) : (
            <motion.p
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="px-4 py-8 text-center text-sm text-muted-foreground"
            >
              Inbox zero. Nice work.
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {lastArchived ? (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={spring}
            className="flex items-center justify-between gap-2 rounded-xl border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-raised"
          >
            <span className="truncate">Archived “{lastArchived.item.subject}”</span>
            <button
              type="button"
              onClick={undo}
              className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <RotateCcw className="size-3" />
              Undo
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

function SwipeRow({
  item,
  threshold,
  spring,
  reduced,
  onArchive,
  onPin,
}: {
  item: SwipeInboxItem;
  threshold: number;
  spring: { duration: number } | { type: "spring"; stiffness: number; damping: number };
  reduced: boolean;
  onArchive: () => void;
  onPin: () => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const scaleLeft = useTransform(x, [0, threshold], [0.75, 1.08]);
  const scaleRight = useTransform(x, [-threshold, 0], [1.08, 0.75]);
  const opacityLeft = useTransform(x, [0, 24, threshold], [0, 0.7, 1]);
  const opacityRight = useTransform(x, [-threshold, -24, 0], [1, 0.7, 0]);

  const handleDragEnd = (_event: PointerEvent | MouseEvent | TouchEvent, info: { offset: { x: number } }) => {
    const rtl = rowRef.current ? getComputedStyle(rowRef.current).direction === "rtl" : false;
    const towardEnd = rtl ? info.offset.x : -info.offset.x;
    const towardStart = -towardEnd;
    if (towardEnd >= threshold) {
      onArchive();
    } else if (towardStart >= threshold) {
      onPin();
    }
  };

  return (
    <motion.div
      ref={rowRef}
      layout
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={spring}
      className="relative overflow-hidden border-b last:border-b-0"
    >
      {/* Revealed action rails behind the draggable row */}
      <div aria-hidden className="absolute inset-0 flex items-center justify-between px-4">
        <motion.div style={{ opacity: opacityLeft, scale: scaleLeft }} className="flex items-center gap-1.5 text-xs font-medium text-primary">
          <Pin className="size-4" />
          <span>{item.pinned ? "Unpin" : "Pin"}</span>
        </motion.div>
        <motion.div style={{ opacity: opacityRight, scale: scaleRight }} className="flex items-center gap-1.5 text-xs font-medium text-success">
          <span>Archive</span>
          <Archive className="size-4" />
        </motion.div>
      </div>

      <motion.div
        drag="x"
        dragConstraints={{ left: -threshold * 1.4, right: threshold * 1.4 }}
        dragElastic={0.3}
        dragSnapToOrigin
        style={{ x }}
        transition={reduced ? { duration: 0 } : undefined}
        onDragEnd={handleDragEnd}
        className="relative flex cursor-grab items-center gap-2 bg-card px-3 py-2.5 active:cursor-grabbing"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {item.pinned ? <Pin className="size-3 shrink-0 text-primary" /> : null}
            <p className="truncate text-sm font-medium text-card-foreground">{item.sender}</p>
            <span className="ms-auto shrink-0 text-[11px] text-muted-foreground tabular-nums">{item.time}</span>
          </div>
          <p className="truncate text-xs text-muted-foreground">{item.subject}</p>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onPin}
            aria-label={`${item.pinned ? "Unpin" : "Pin"} ${item.subject}`}
            className={cn(
              "flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              item.pinned && "text-primary",
            )}
          >
            <Pin className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={onArchive}
            aria-label={`Archive ${item.subject}`}
            className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-success/10 hover:text-success focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Archive className="size-3.5" />
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
