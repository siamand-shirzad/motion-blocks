// Escape: a playful button that runs away from the mouse. When the pointer
// comes within reach it springs off in the opposite direction, staying inside
// its area and hopping across when it is cornered. After a few escapes it
// gives up and lets itself be clicked. Only a mouse sets it off: keyboard,
// touch and pen users can always press it normally, and focus brings it home.

import { useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent } from "react";
import { motion, useSpring } from "motion/react";

import { cn } from "@/lib/cn";

export type EscapeButtonProps = {
  children?: ReactNode;
  onClick?: () => void;
  /** How close the pointer may come before it flees, in px. */
  reach?: number;
  /** How many times it escapes before giving up. */
  patience?: number;
  /** How lively the dodge is, 0 (none) to 100. */
  bounce?: number;
  /** Content laid out beside the runaway button (for example the safe choice). */
  beside?: ReactNode;
  className?: string;
  buttonClassName?: string;
};

export function EscapeButton({ children = "No thanks", onClick, reach = 40, patience = 5, bounce = 40, beside, className, buttonClassName }: EscapeButtonProps) {
  const spring = { stiffness: 300, damping: 26 - bounce * 0.16, mass: 0.7 };
  const x = useSpring(0, spring);
  const y = useSpring(0, spring);
  const arena = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [escapes, setEscapes] = useState(0);
  const lastDodge = useRef(-Infinity);
  const tired = escapes >= patience;

  const flee = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || tired || !arena.current || !button.current) return;
    const a = arena.current.getBoundingClientRect();
    const b = button.current.getBoundingClientRect();
    const cx = b.left + b.width / 2;
    const cy = b.top + b.height / 2;
    // Distance from the pointer to the button's edge, not its centre.
    const dx = e.clientX - Math.max(b.left, Math.min(e.clientX, b.right));
    const dy = e.clientY - Math.max(b.top, Math.min(e.clientY, b.bottom));
    if (Math.hypot(dx, dy) > reach) return;
    // One dodge at a time: while it is still springing away, ignore the chase.
    if (e.timeStamp - lastDodge.current < 260) return;
    lastDodge.current = e.timeStamp;

    // Where the button sits with no offset, and how far it may move each way inside the arena.
    const homeL = b.left - x.get();
    const homeT = b.top - y.get();
    const minX = a.left - homeL + 6;
    const maxX = a.right - b.width - homeL - 6;
    const minY = a.top - homeT + 6;
    const maxY = a.bottom - b.height - homeT - 6;

    let vx = cx - e.clientX;
    let vy = cy - e.clientY;
    const len = Math.hypot(vx, vy) || 1;
    vx /= len;
    vy /= len;
    const jump = reach * 1.5 + Math.max(b.width, b.height) * 0.6;
    let nx = x.get() + vx * jump;
    let ny = y.get() + vy * jump;
    // Cornered: hop to the far side of the arena instead of pressing into the wall.
    if (nx < minX || nx > maxX) nx = nx < minX ? maxX - Math.random() * (maxX - minX) * 0.3 : minX + Math.random() * (maxX - minX) * 0.3;
    if (ny < minY || ny > maxY) ny = ny < minY ? maxY - Math.random() * (maxY - minY) * 0.3 : minY + Math.random() * (maxY - minY) * 0.3;
    x.set(Math.max(minX, Math.min(maxX, nx)));
    y.set(Math.max(minY, Math.min(maxY, ny)));
    setEscapes((n) => n + 1);
  };

  const home = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <div ref={arena} onPointerMove={flee} className={cn("relative flex min-h-40 w-full items-center justify-center gap-3", className)}>
      {beside}
      <motion.button
        ref={button}
        type="button"
        style={{ x, y }}
        onFocus={home}
        onClick={onClick}
        animate={tired ? { rotate: [0, -4, 4, -2, 0] } : { rotate: 0 }}
        transition={{ duration: 0.5 }}
        className={cn(
          "relative z-10 inline-flex h-10 items-center justify-center rounded-xl border bg-card px-4 text-sm font-medium shadow-card transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          buttonClassName,
        )}
      >
        {children}
      </motion.button>
    </div>
  );
}
