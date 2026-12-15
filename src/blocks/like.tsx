// Like button: a heart that pops when you like something. The heart squashes
// on press, springs back filled, and throws a ring and a spray of little dots
// outward, while the count rolls up a digit. Unliking deflates it quietly.
// It is a toggle button (aria-pressed) whose label carries the count; the
// burst is decoration and is skipped under reduced motion.

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Heart } from "lucide-react";

import { cn } from "@/lib/cn";

export type LikeButtonProps = {
  liked?: boolean;
  defaultLiked?: boolean;
  onChange?: (liked: boolean) => void;
  /** Likes from everyone else; your like adds one. */
  count?: number;
  /** Heart size in px. */
  size?: number;
  /** Dots thrown out by the burst. */
  particles?: number;
  /** How lively the heart lands, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const format = (n: number) => (n >= 10000 ? `${(n / 1000).toFixed(1)}k` : n.toLocaleString("en-US"));

export function LikeButton({ liked: controlled, defaultLiked = false, onChange, count = 1204, size = 22, particles = 8, bounce = 60, className }: LikeButtonProps) {
  const [inner, setInner] = useState(defaultLiked);
  const liked = controlled ?? inner;
  const reduce = useReducedMotion();
  // Bumped on every like so the burst replays.
  const [burst, setBurst] = useState(0);
  const total = count + (liked ? 1 : 0);

  const toggle = () => {
    const next = !liked;
    setInner(next);
    if (next) setBurst((b) => b + 1);
    onChange?.(next);
  };

  const heart = "var(--chart-4)";
  const reach = size * 1.25;
  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={`Like, ${total.toLocaleString("en-US")} likes`}
      onClick={toggle}
      className={cn(
        "group inline-flex h-10 min-w-10 select-none items-center gap-1.5 rounded-full px-2.5 text-sm font-medium tabular-nums text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        liked && "text-foreground",
        className,
      )}
    >
      <span className="relative flex items-center justify-center" style={{ width: size, height: size }} aria-hidden>
        {/* The burst: a ring that blooms and fades, and dots flung outward. */}
        <AnimatePresence>
          {liked && !reduce && burst > 0 && (
            <motion.span key={burst} className="pointer-events-none absolute inset-0" exit={{ opacity: 0 }}>
              <motion.span
                className="absolute inset-0 rounded-full border-2"
                style={{ borderColor: heart }}
                initial={{ scale: 0.2, opacity: 0.9 }}
                animate={{ scale: 2.1, opacity: 0, borderWidth: 0 }}
                transition={{ duration: 0.5, ease: [0.2, 0.7, 0.3, 1] }}
              />
              {Array.from({ length: particles }, (_, i) => {
                const a = (i / particles) * Math.PI * 2 - Math.PI / 2;
                const far = reach * (i % 2 ? 0.85 : 1.1);
                return (
                  <motion.span
                    key={i}
                    className="absolute start-1/2 top-1/2 size-1.5 -ms-[3px] -mt-[3px] rounded-full"
                    style={{ background: `var(--chart-${(i % 5) + 1})` }}
                    initial={{ x: 0, y: 0, scale: 0 }}
                    animate={{ x: Math.cos(a) * far, y: Math.sin(a) * far, scale: [0, 1.2, 0] }}
                    transition={{ duration: 0.6, delay: 0.08, ease: [0.15, 0.8, 0.3, 1] }}
                  />
                );
              })}
            </motion.span>
          )}
        </AnimatePresence>
        {/* Remounted on every like, so it springs up from small; bounce sets the overshoot. */}
        <motion.span
          key={liked ? burst : "off"}
          className="relative flex"
          whileTap={{ scale: 0.72 }}
          initial={liked && burst > 0 ? { scale: 0.4 } : false}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 520, damping: 9 + (100 - bounce) * 0.2 }}
        >
          <Heart
            style={{ width: size, height: size, color: liked ? heart : undefined, fill: liked ? heart : "transparent" }}
            className="transition-[fill,color] duration-200 group-hover:text-foreground"
            strokeWidth={liked ? 0 : 2}
          />
        </motion.span>
      </span>
      {/* The count rolls: the old number slides away as the new one arrives. */}
      <span className="relative inline-flex overflow-hidden" dir="ltr">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={total}
            initial={{ y: liked ? "100%" : "-100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: liked ? "-100%" : "100%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 - bounce * 0.15 }}
          >
            {format(total)}
          </motion.span>
        </AnimatePresence>
      </span>
    </button>
  );
}
