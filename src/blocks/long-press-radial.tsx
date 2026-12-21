// Long-press radial menu: hold the center button (or click/press Space/Enter)
// to bloom a circular ring of actions around it. While holding, drag toward
// any action to snap its magnetic highlight; release to trigger it.
// Accessibility: keyboard users can toggle the ring with Enter/Space, cycle
// actions with arrow keys, confirm with Enter, and dismiss with Escape.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bookmark, Copy, Heart, Plus, Share2, Trash2, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type RadialAction = {
  id: string;
  label: string;
  icon: LucideIcon;
  tone?: "default" | "destructive";
};

export type LongPressRadialProps = {
  actions?: RadialAction[];
  onSelect?: (action: RadialAction) => void;
  /** Distance of action buttons from center in px. */
  radius?: number;
  /** Spring liveliness, 0 (calm) to 100 (bouncy). */
  bounce?: number;
  sound?: boolean;
  className?: string;
};

const SEED_ACTIONS: RadialAction[] = [
  { id: "like", label: "Like", icon: Heart },
  { id: "save", label: "Save", icon: Bookmark },
  { id: "copy", label: "Copy", icon: Copy },
  { id: "share", label: "Share", icon: Share2 },
  { id: "delete", label: "Delete", icon: Trash2, tone: "destructive" },
];

export function LongPressRadial({
  actions = SEED_ACTIONS,
  onSelect,
  radius = 74,
  bounce = 36,
  sound = true,
  className,
}: LongPressRadialProps) {
  const reduced = useReducedMotion();
  const centerRef = useRef<HTMLButtonElement>(null);
  const holdTimerRef = useRef<number | null>(null);
  const draggingRef = useRef(false);
  const activeRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [lastLabel, setLastLabel] = useState<string>("");

  activeRef.current = active;

  const spring = reduced
    ? { duration: 0.08 }
    : { type: "spring" as const, stiffness: 460 + bounce * 1.6, damping: Math.max(16, 30 - bounce * 0.14) };

  const positions = actions.map((_, index) => {
    const start = -Math.PI * 0.85;
    const span = Math.PI * 1.7;
    const angle = actions.length > 1 ? start + (span * index) / (actions.length - 1) : -Math.PI / 2;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    };
  }, []);

  const setActiveWithSound = (next: number | null) => {
    if (next !== activeRef.current) {
      setActive(next);
      if (next !== null && sound) playSound("tick", next / Math.max(1, actions.length - 1));
    }
  };

  const commit = (index: number) => {
    const action = actions[index];
    if (!action) return;
    setLastLabel(action.label);
    onSelect?.(action);
    if (sound) playSound(action.tone === "destructive" ? "delete" : "select");
    setOpen(false);
    setActive(null);
  };

  const startHold = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    draggingRef.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      setOpen(true);
      setActive(null);
      if (sound) playSound("open");
    }, 180);
  };

  const moveHold = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current || !open || !centerRef.current) return;
    const rect = centerRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = event.clientX - cx;
    const dy = event.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 26) {
      setActiveWithSound(null);
      return;
    }
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < positions.length; i++) {
      const p = positions[i];
      const d = Math.hypot(dx - p.x, dy - p.y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    setActiveWithSound(best);
  };

  const endHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (open && activeRef.current !== null) {
      commit(activeRef.current);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      setActive(null);
      if (sound) playSound("close");
    } else if (open && (event.key === "ArrowRight" || event.key === "ArrowDown")) {
      event.preventDefault();
      const next = active === null ? 0 : (active + 1) % actions.length;
      setActiveWithSound(next);
    } else if (open && (event.key === "ArrowLeft" || event.key === "ArrowUp")) {
      event.preventDefault();
      const next = active === null ? actions.length - 1 : (active - 1 + actions.length) % actions.length;
      setActiveWithSound(next);
    } else if (open && event.key === "Enter" && active !== null) {
      event.preventDefault();
      commit(active);
    }
  };

  return (
    <div className={cn("flex min-h-[15rem] w-full flex-col items-center justify-center gap-3", className)}>
      <div className="relative flex size-48 items-center justify-center">
        <AnimatePresence>
          {open
            ? actions.map((action, index) => {
                const Icon = action.icon;
                const pos = positions[index];
                const isSelected = active === index;
                return (
                  <motion.button
                    key={action.id}
                    type="button"
                    aria-label={action.label}
                    initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                    animate={{
                      opacity: 1,
                      x: pos.x,
                      y: pos.y,
                      scale: isSelected ? 1.18 : 1,
                    }}
                    exit={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                    transition={spring}
                    onMouseEnter={() => setActiveWithSound(index)}
                    onClick={() => commit(index)}
                    className={cn(
                      "absolute flex size-11 items-center justify-center rounded-full border shadow-raised transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      isSelected
                        ? action.tone === "destructive"
                          ? "border-destructive bg-destructive text-primary-foreground"
                          : "border-primary bg-primary text-primary-foreground"
                        : "bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    <Icon className="size-4" />
                  </motion.button>
                );
              })
            : null}
        </AnimatePresence>

        <motion.button
          ref={centerRef}
          type="button"
          aria-expanded={open}
          aria-label={open ? "Close quick actions" : "Hold or tap for quick actions"}
          onPointerDown={startHold}
          onPointerMove={moveHold}
          onPointerUp={endHold}
          onPointerCancel={endHold}
          onClick={() => {
            if (holdTimerRef.current !== null) {
              window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }
            if (!open) {
              setOpen(true);
              if (sound) playSound("open");
            } else if (active === null) {
              setOpen(false);
              if (sound) playSound("close");
            }
          }}
          onKeyDown={handleKeyDown}
          animate={{ rotate: open ? 45 : 0, scale: open ? 0.94 : 1 }}
          transition={spring}
          className="relative z-10 flex size-14 touch-none items-center justify-center rounded-full bg-primary text-primary-foreground shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Plus className="size-6" />
        </motion.button>
      </div>

      <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
        {open && active !== null
          ? actions[active].label
          : lastLabel
            ? `Action: ${lastLabel}`
            : "Hold & drag, or tap"}
      </p>
    </div>
  );
}
