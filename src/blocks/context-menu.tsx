// Context menu: the iOS long-press menu. Press and hold a message and it
// slowly sinks (~0.96) as the hold builds; at the threshold it lifts out of
// the conversation on a bouncy spring (scale up, deeper shadow) while
// everything else blurs, and a Liquid Glass menu and a reaction bar grow out
// of it. Without lifting your finger you can slide onto an item and release
// to choose it, as on iOS; or let go and tap. Right-click opens it too.
// Keyboard: focus the message and press Enter, the Menu key or Shift+F10; the
// menu is role="menu" with arrow keys, Home/End, Enter and Escape (Tab reaches
// the reaction buttons; tabbing out closes it), and focus returns to the
// message when it closes.

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import { Copy, Heart, Reply, ThumbsDown, ThumbsUp, Trash } from "lucide-react";

import { cn } from "@/lib/cn";

export type ContextMenuProps = {
  message?: string;
  /** How long to hold before the menu opens, in ms. */
  holdMs?: number;
  /** How far the message lifts when the menu opens, 1 to 1.15. */
  lift?: number;
  /** Overshoot as it lifts, 0 (none) to 100. */
  bounce?: number;
  /** Strength of the glass refraction lens in px (Chromium only). */
  refraction?: number;
  onSelect?: (item: string) => void;
  className?: string;
};

const ITEMS = [
  { label: "Reply", icon: Reply },
  { label: "Copy", icon: Copy },
  { label: "Delete", icon: Trash, destructive: true },
];
const ITEM_H = 40;
const REACTIONS = [
  { label: "Love", icon: Heart },
  { label: "Like", icon: ThumbsUp },
  { label: "Dislike", icon: ThumbsDown },
];

/** Liquid Glass: blur + saturate everywhere, plus an SVG displacement lens where backdrop-filter accepts url(). */
function useGlass(strength: number) {
  const id = `glass-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [lens, setLens] = useState(false);
  useEffect(() => {
    setLens(typeof CSS !== "undefined" && CSS.supports("backdrop-filter", `url(#${id})`) && /Chrome\//.test(navigator.userAgent));
  }, [id]);
  const base = "blur(18px) saturate(190%)";
  const svg = (
    <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.01 0.014" numOctaves={2} seed={3} result="noise" />
        <feGaussianBlur in="noise" stdDeviation="3" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale={strength} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
  // Same string on both keys: in Chromium the prefixed name aliases the standard one, so a bare `base` would wipe the lens.
  const filter = lens && strength > 0 ? `url(#${id}) ${base}` : base;
  return { svg, style: { backdropFilter: filter, WebkitBackdropFilter: filter } };
}

function GlassRim() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--rim)_55%,transparent),transparent_38%)] shadow-[inset_0_1px_0_var(--rim),inset_0_0_0_1px_color-mix(in_oklab,var(--rim)_45%,transparent)]"
    />
  );
}

const GLASS = "[--rim:color-mix(in_oklab,var(--card)_90%,transparent)] dark:[--rim:color-mix(in_oklab,var(--foreground)_24%,transparent)] bg-[color-mix(in_oklab,var(--card)_60%,transparent)] shadow-raised";

export function ContextMenu({
  message = "Running 10 min late, grab us a table?",
  holdMs = 450,
  lift = 1.05,
  bounce = 45,
  refraction = 18,
  onSelect,
  className,
}: ContextMenuProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const glass = useGlass(refraction);
  const bubble = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const scale = useMotionValue(1);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const hold = useRef<{ timer?: number; down: boolean }>({ down: false });

  const liftSpring = reduce ? { type: "spring" as const, stiffness: 500, damping: 50 } : { type: "spring" as const, stiffness: 420, damping: Math.max(12, 30 - bounce * 0.2) };
  const to = (v: number, t: object) => {
    anim.current?.stop();
    anim.current = animate(scale, v, t);
  };

  const show = (focusMenu: boolean) => {
    setOpen(true);
    setActive(null);
    to(lift, liftSpring);
    navigator.vibrate?.(8);
    if (focusMenu) requestAnimationFrame(() => menu.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus());
  };
  const close = (item?: string) => {
    setOpen(false);
    setActive(null);
    to(1, liftSpring);
    if (item) {
      setPicked(item);
      onSelect?.(item);
    }
    requestAnimationFrame(() => bubble.current?.focus({ preventScroll: true }));
  };

  useEffect(
    () => () => {
      window.clearTimeout(hold.current.timer);
      anim.current?.stop();
    },
    [],
  );

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (open || (e.pointerType === "mouse" && e.button !== 0)) return;
    hold.current = { down: true };
    // The press sinks a little while the hold builds.
    to(0.96, { duration: holdMs / 1000, ease: [0.3, 0, 0.6, 1] });
    hold.current.timer = window.setTimeout(() => show(false), holdMs);
  };
  const cancelHold = () => {
    window.clearTimeout(hold.current.timer);
    if (!open) {
      hold.current.down = false; // a short tap: no slide-to-select pending
      to(1, { type: "spring", stiffness: 600, damping: 30 });
    }
  };

  // While the finger is still down after the lift, the item under it is the active one.
  useEffect(() => {
    if (!open) return;
    const move = (e: PointerEvent) => {
      if (!hold.current.down) return;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-item]");
      setActive(el && root.current?.contains(el) ? el.dataset.item ?? null : null);
    };
    const up = (e: PointerEvent) => {
      if (!hold.current.down) return;
      hold.current.down = false;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-item]");
      const item = el && root.current?.contains(el) ? el.dataset.item : undefined;
      if (item) close(item);
      else setActive(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    // close is stable enough for the lifetime of one open menu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const focusItem = (dir: 1 | -1 | "first" | "last") => {
    const all = [...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const next = dir === "first" ? 0 : dir === "last" ? all.length - 1 : (at + dir + all.length) % all.length;
    all[next]?.focus();
  };

  // A release that slides onto an item is handled by the window listener; taps and keyboard land here.
  const pick = (label: string) => () => close(label);

  return (
    <div
      ref={root}
      onBlur={(e) => {
        // Tabbing out of the menu and reactions closes it.
        if (open && !e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
          to(1, liftSpring);
        }
      }}
      className={cn("relative isolate flex h-72 w-[19rem] flex-col justify-end gap-2 overflow-hidden rounded-[2rem] bg-[linear-gradient(160deg,var(--accent),var(--muted)_60%,color-mix(in_oklab,var(--chart-2)_30%,var(--muted)))] p-4 shadow-raised", className)}>
      {glass.svg}
      <motion.div className="flex flex-col gap-2" animate={{ filter: open ? "blur(6px)" : "blur(0px)", opacity: open ? 0.6 : 1 }} transition={{ duration: 0.25 }} aria-hidden={open}>
        <p className="max-w-[75%] self-start rounded-2xl rounded-es-md bg-card px-3 py-2 text-sm shadow-card">Are you two still coming tonight?</p>
        <p className="self-center text-[10px] text-muted-foreground">Today 7:42 PM</p>
      </motion.div>

      <AnimatePresence>
        {open && <motion.div key="scrim" aria-hidden className="absolute inset-0 z-10 bg-[color-mix(in_oklab,var(--foreground)_12%,transparent)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => close()} />}
      </AnimatePresence>

      {/* The preview moves up to make room for the menu below it, as on iOS. */}
      <motion.div className="relative z-20 flex flex-col items-end" animate={{ y: open ? -(ITEMS.length * ITEM_H - 2) : 0 }} transition={liftSpring}>
        <AnimatePresence>
          {open && (
            <motion.div
              key="reactions"
              role="group"
              aria-label="Reactions"
              style={glass.style}
              className={cn(GLASS, "absolute bottom-full end-0 mb-2 flex origin-bottom-right gap-1 rounded-full p-1 rtl:origin-bottom-left")}
              initial={{ opacity: 0, scale: 0.4, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.6, y: 8, transition: { duration: 0.15 } }}
              transition={{ ...liftSpring, delay: reduce ? 0 : 0.04 }}
            >
              <GlassRim />
              {REACTIONS.map(({ label, icon: Icon }) => (
                <button
                  key={label}
                  type="button"
                  data-item={label}
                  aria-label={label}
                  onClick={pick(label)}
                  className={cn("relative flex size-10 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", active === label && "bg-primary text-primary-foreground")}
                >
                  <Icon className="size-[18px]" />
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          ref={bubble}
          tabIndex={0}
          role="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Message: ${message}. Press Enter for actions.`}
          style={{ scale }}
          onPointerDown={onPointerDown}
          onPointerUp={cancelHold}
          onPointerLeave={cancelHold}
          onPointerCancel={cancelHold}
          onContextMenu={(e) => {
            e.preventDefault();
            window.clearTimeout(hold.current.timer);
            if (!open) show(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " " || e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) {
              e.preventDefault();
              show(true);
            }
          }}
          className={cn(
            "max-w-[80%] origin-bottom-right cursor-default touch-none select-none rounded-2xl rounded-ee-md bg-primary px-3 py-2 text-sm text-primary-foreground transition-shadow duration-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 rtl:origin-bottom-left",
            open ? "shadow-[0_24px_48px_-16px_color-mix(in_oklab,var(--foreground)_45%,transparent)]" : "shadow-card",
          )}
        >
          {message}
          {picked && !open && <span className="mt-1 block text-[10px] opacity-80">{picked === "Love" || picked === "Like" || picked === "Dislike" ? `You reacted: ${picked}` : `${picked} selected`}</span>}
        </motion.div>

        <AnimatePresence>
          {open && (
            <motion.div
              key="menu"
              ref={menu}
              role="menu"
              aria-label="Message actions"
              style={glass.style}
              className={cn(GLASS, "absolute end-0 top-full mt-2 w-48 origin-top-right overflow-hidden rounded-2xl rtl:origin-top-left")}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.14 } }}
              transition={liftSpring}
              onKeyDown={(e) => {
                const k: Record<string, 1 | -1 | "first" | "last"> = { ArrowDown: 1, ArrowUp: -1, Home: "first", End: "last" };
                if (e.key in k) {
                  e.preventDefault();
                  focusItem(k[e.key]);
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  close();
                }
              }}
            >
              <GlassRim />
              {ITEMS.map(({ label, icon: Icon, destructive }) => (
                <button
                  key={label}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  data-item={label}
                  onClick={pick(label)}
                  onPointerEnter={() => setActive(label)}
                  className={cn(
                    "relative flex h-10 w-full items-center justify-between border-t border-[color-mix(in_oklab,var(--foreground)_8%,transparent)] px-3.5 text-sm first:border-t-0 focus-visible:bg-[color-mix(in_oklab,var(--foreground)_10%,transparent)] focus-visible:outline-none",
                    destructive && "text-destructive",
                    active === label && "bg-[color-mix(in_oklab,var(--foreground)_12%,transparent)]",
                  )}
                >
                  {label}
                  <Icon className="size-4" />
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
