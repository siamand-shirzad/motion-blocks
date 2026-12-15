// Emoji reactions: the reaction row under a message. Hover the smiley button
// and a tray of emoji springs up, one after another; moving along the tray
// magnifies the emoji under the pointer like a dock. Pick one and it drops
// into a counted chip (or bumps an existing one); tap a chip to add or take
// back your reaction. From the keyboard, Enter or an arrow key opens the
// tray, arrows move between emoji, and Escape closes it. Chips are toggle buttons whose
// labels carry the emoji name and count.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { FaceSlightlySmilingPlus } from "lucide-react";

import { cn } from "@/lib/cn";

export type Reaction = { emoji: string; count: number; mine?: boolean };

export type EmojiReactionsProps = {
  reactions?: Reaction[];
  onChange?: (reactions: Reaction[]) => void;
  /** The emoji offered in the tray, with their spoken names. */
  choices?: { emoji: string; name: string }[];
  /** How big the emoji under the pointer grows, 1 to 2.5. */
  magnify?: number;
  /** Delay between emoji as the tray opens, in ms. */
  stagger?: number;
  /** How lively everything moves, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const CHOICES = [
  { emoji: "👍", name: "thumbs up" },
  { emoji: "❤️", name: "heart" },
  { emoji: "😂", name: "laughing" },
  { emoji: "🎉", name: "party" },
  { emoji: "😮", name: "surprised" },
  { emoji: "🙏", name: "thank you" },
];

function TrayEmoji({ emoji, name, pointer, magnify, index, stagger, spring, onPick, onKey }: {
  emoji: string;
  name: string;
  pointer: MotionValue<number>;
  magnify: number;
  index: number;
  stagger: number;
  spring: { stiffness: number; damping: number };
  onPick: () => void;
  onKey: (e: React.KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  // Scale falls off with distance from the pointer: the dock effect.
  const target = useTransform(pointer, (x) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r || !Number.isFinite(x)) return 1;
    const d = Math.abs(x - (r.left + r.width / 2));
    return 1 + (magnify - 1) * Math.max(0, 1 - d / 90) ** 2;
  });
  const scale = useSpring(target, spring);
  const y = useTransform(scale, (s) => -(s - 1) * 14);

  return (
    <motion.button
      ref={ref}
      type="button"
      role="menuitem"
      aria-label={name}
      onClick={onPick}
      onKeyDown={onKey}
      initial={{ opacity: 0, y: 12, scale: 0.4 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.4, transition: { duration: 0.1 } }}
      transition={{ type: "spring", ...spring, delay: (index * stagger) / 1000 }}
      className="flex size-10 shrink-0 items-center justify-center rounded-full focus-visible:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <motion.span style={{ scale, y }} className="block origin-bottom text-2xl leading-none">
        {emoji}
      </motion.span>
    </motion.button>
  );
}

export function EmojiReactions({ reactions: given, onChange, choices = CHOICES, magnify = 1.7, stagger = 30, bounce = 45, className }: EmojiReactionsProps) {
  const [local, setLocal] = useState<Reaction[]>([{ emoji: "🎉", count: 4 }, { emoji: "❤️", count: 2, mine: true }]);
  const reactions = given ?? local;
  const update = (next: Reaction[]) => {
    if (!given) setLocal(next);
    onChange?.(next);
  };

  const [open, setOpen] = useState(false);
  const pointer = useMotionValue(Number.POSITIVE_INFINITY);
  const closeTimer = useRef(0);
  const tray = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const show = () => {
    window.clearTimeout(closeTimer.current);
    setOpen(true);
  };
  // A short grace period lets the pointer cross the gap between button and tray.
  const hide = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 180);
  };

  const pick = (emoji: string) => {
    const found = reactions.find((r) => r.emoji === emoji);
    if (found?.mine) update(reactions);
    else if (found) update(reactions.map((r) => (r.emoji === emoji ? { ...r, count: r.count + 1, mine: true } : r)));
    else update([...reactions, { emoji, count: 1, mine: true }]);
    setOpen(false);
    trigger.current?.focus();
  };
  const toggle = (emoji: string) => {
    update(
      reactions
        .map((r) => (r.emoji === emoji ? { ...r, count: r.count + (r.mine ? -1 : 1), mine: !r.mine } : r))
        .filter((r) => r.count > 0),
    );
  };

  const nameOf = (emoji: string) => choices.find((c) => c.emoji === emoji)?.name ?? emoji;
  const spring = { stiffness: 420, damping: 30 - bounce * 0.18 };

  const onTrayKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const items = Array.from(tray.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? []);
    const i = items.indexOf(e.currentTarget);
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const fwd = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === fwd) items[(i + 1) % items.length]?.focus();
    else if (e.key === back) items[(i - 1 + items.length) % items.length]?.focus();
    else if (e.key === "Escape") {
      setOpen(false);
      trigger.current?.focus();
    } else return;
    e.preventDefault();
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <AnimatePresence initial={false} mode="popLayout">
        {reactions.map((r) => (
          <motion.button
            key={r.emoji}
            layout
            type="button"
            aria-pressed={!!r.mine}
            aria-label={`${nameOf(r.emoji)}, ${r.count} ${r.count === 1 ? "reaction" : "reactions"}`}
            onClick={() => toggle(r.emoji)}
            initial={{ opacity: 0, scale: 0.4, y: -18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.5 }}
            whileTap={{ scale: 0.9 }}
            transition={{ type: "spring", ...spring }}
            className={cn(
              "inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              r.mine ? "border-primary/50 bg-accent text-accent-foreground" : "bg-card hover:bg-muted",
            )}
          >
            <span aria-hidden className="text-base leading-none">{r.emoji}</span>
            <span className="relative inline-flex overflow-hidden" dir="ltr" aria-hidden>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={r.count} initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "-100%" }} transition={{ type: "spring", ...spring }}>
                  {r.count}
                </motion.span>
              </AnimatePresence>
            </span>
          </motion.button>
        ))}
      </AnimatePresence>

      <motion.div layout className="relative" onPointerEnter={(e) => e.pointerType === "mouse" && show()} onPointerLeave={(e) => e.pointerType === "mouse" && hide()}>
        <button
          ref={trigger}
          type="button"
          aria-label="Add reaction"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : show())}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              show();
              requestAnimationFrame(() => tray.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus());
            }
            if (e.key === "Escape") setOpen(false);
          }}
          className={cn(
            "flex size-10 items-center justify-center rounded-full border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            open && "bg-muted text-foreground",
          )}
        >
          <FaceSlightlySmilingPlus className="size-4" />
        </button>
        <AnimatePresence>
          {open && (
            <motion.div
              ref={tray}
              role="menu"
              aria-label="Reactions"
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.95, transition: { duration: 0.12 } }}
              transition={{ type: "spring", ...spring }}
              onPointerMove={(e) => pointer.set(e.clientX)}
              onPointerLeave={() => pointer.set(Number.POSITIVE_INFINITY)}
              className="absolute bottom-full start-1/2 z-20 mb-2 flex origin-bottom -translate-x-1/2 items-end gap-0.5 rounded-full border bg-popover p-1 shadow-raised rtl:translate-x-1/2"
            >
              {choices.map((c, i) => (
                <TrayEmoji key={c.emoji} {...c} index={i} pointer={pointer} magnify={magnify} stagger={stagger} spring={spring} onPick={() => pick(c.emoji)} onKey={onTrayKey} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
