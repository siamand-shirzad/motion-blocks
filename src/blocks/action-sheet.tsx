// Action sheet: the iOS sheet of choices that rises from the bottom edge, in
// Liquid Glass. Tap Share on the photo and a grouped glass panel springs up
// with a separate Cancel button beneath it; the photo behind dims. Each row
// gives press feedback (it highlights and the glass squeezes to ~0.97, then
// springs back), and you can slide your finger across rows before lifting, as
// on iOS. A flick down on the sheet's title, a tap on the dimmed area or Escape
// cancels. It is a modal role="dialog": focus moves to the first action,
// arrows move between actions, and focus returns to the trigger on close.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useDragControls, useReducedMotion } from "motion/react";
import { Copy, Heart, Share, Trash } from "lucide-react";

import { cn } from "@/lib/cn";

export type ActionSheetAction = { label: string; icon?: ReactNode; destructive?: boolean };

export type ActionSheetProps = {
  title?: string;
  message?: string;
  actions?: ActionSheetAction[];
  cancelLabel?: string;
  onAction?: (label: string) => void;
  /** Spring stiffness for the sheet, 200–600. */
  stiffness?: number;
  /** Overshoot as the sheet lands, 0 (none) to 100. */
  bounce?: number;
  /** How far a pressed row squeezes the glass, 0 to 10 (%). */
  squeeze?: number;
  /** Strength of the glass refraction lens in px (Chromium only). */
  refraction?: number;
  className?: string;
};

const DEFAULT_ACTIONS: ActionSheetAction[] = [
  { label: "Share Photo", icon: <Share className="size-4" /> },
  { label: "Add to Favorites", icon: <Heart className="size-4" /> },
  { label: "Duplicate", icon: <Copy className="size-4" /> },
  { label: "Delete Photo", icon: <Trash className="size-4" />, destructive: true },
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
        <feTurbulence type="fractalNoise" baseFrequency="0.009 0.013" numOctaves={2} seed={9} result="noise" />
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

const GLASS = "[--rim:color-mix(in_oklab,var(--card)_90%,transparent)] dark:[--rim:color-mix(in_oklab,var(--foreground)_24%,transparent)] bg-[color-mix(in_oklab,var(--card)_55%,transparent)] shadow-raised";

export function ActionSheet({
  title = "Sunset at Baker Beach",
  message = "Taken June 14 · 12.2 MP",
  actions = DEFAULT_ACTIONS,
  cancelLabel = "Cancel",
  onAction,
  stiffness = 420,
  bounce = 30,
  squeeze = 3,
  refraction = 22,
  className,
}: ActionSheetProps) {
  const [open, setOpen] = useState(false);
  const [pressed, setPressed] = useState<number | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const glass = useGlass(refraction);
  const headingId = useId();
  const dragging = useRef(false);
  const dragControls = useDragControls();

  const spring = reduce ? { type: "spring" as const, stiffness: 400, damping: 50 } : { type: "spring" as const, stiffness, damping: Math.max(16, 38 - bounce * 0.2) };
  const press = reduce ? { type: "spring" as const, stiffness: 600, damping: 50 } : { type: "spring" as const, stiffness: 700, damping: 28 };

  useEffect(() => {
    if (open) requestAnimationFrame(() => panel.current?.querySelector<HTMLButtonElement>("[data-action]")?.focus());
  }, [open]);

  const close = (label?: string) => {
    setOpen(false);
    setPressed(null);
    if (label) {
      setLast(label);
      onAction?.(label);
    }
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };

  // Slide-to-select: while a finger is down, the row under it is the pressed one.
  const track = (e: React.PointerEvent) => {
    if (dragging.current || (!e.buttons && e.pointerType === "mouse")) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-index]");
    const i = el && panel.current?.contains(el) ? Number(el.dataset.index) : null;
    setPressed(i);
  };

  const rows = [...actions.map((a, i) => ({ ...a, i })), { label: cancelLabel, i: actions.length, destructive: false, icon: undefined }];
  const groupPressed = pressed !== null && pressed < actions.length;

  return (
    <div className={cn("relative isolate h-72 w-[19rem] overflow-hidden rounded-[2rem] bg-muted shadow-raised", className)}>
      {glass.svg}
      {/* The photo: a gradient sunset. */}
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,var(--chart-1)_0%,var(--chart-4)_45%,var(--chart-3)_70%,var(--chart-5)_100%)]">
        <div className="absolute start-1/2 top-[52%] size-24 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,var(--warning),transparent_70%)] rtl:translate-x-1/2" />
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-2/5 w-full">
          <path d="M0 18 Q 20 8 40 16 T 75 12 T 100 15 V40 H0Z" fill="var(--chart-1)" opacity="0.75" />
          <path d="M0 28 Q 30 20 55 27 T 100 24 V40 H0Z" fill="var(--foreground)" opacity="0.55" />
        </svg>
      </div>

      <div className="absolute inset-x-4 top-4 flex items-center justify-between">
        <span className="rounded-full bg-[color-mix(in_oklab,var(--foreground)_35%,transparent)] px-3 py-1 text-xs font-medium text-background" aria-live="polite">
          {last ?? "Photos"}
        </span>
        <motion.button
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          whileTap={{ scale: 0.92 }}
          style={glass.style}
          className={cn(GLASS, "relative flex size-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50")}
          aria-label="Share options"
        >
          <GlassRim />
          <Share className="size-[18px]" />
        </motion.button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            key="scrim"
            aria-hidden
            className="absolute inset-0 bg-[color-mix(in_oklab,var(--foreground)_38%,transparent)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => close()}
          />
        )}
        {open && (
          <motion.div
            key="sheet"
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={headingId}
            className="absolute inset-x-2 bottom-2 flex touch-none select-none flex-col gap-2"
            initial={{ y: "110%", scale: 0.96 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: "115%", scale: 0.98, transition: { type: "spring", stiffness: 500, damping: 45 } }}
            transition={spring}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.08, bottom: 0.6 }}
            onDragStart={() => {
              dragging.current = true;
              setPressed(null);
            }}
            onDragEnd={(_, info) => {
              if (info.offset.y + info.velocity.y * 0.2 > 90) close();
            }}
            onPointerDown={(e) => {
              dragging.current = false;
              track(e);
            }}
            onPointerMove={track}
            onPointerUp={() => {
              if (dragging.current) return;
              const i = pressed;
              setPressed(null);
              if (i !== null) close(i < actions.length ? actions[i].label : undefined);
            }}
            onPointerLeave={() => setPressed(null)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                close();
                return;
              }
              if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Tab") return;
              e.preventDefault();
              const all = [...(panel.current?.querySelectorAll<HTMLButtonElement>("[data-action]") ?? [])];
              const at = all.indexOf(document.activeElement as HTMLButtonElement);
              const back = e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey);
              all[(at + (back ? -1 : 1) + all.length) % all.length]?.focus();
            }}
          >
            <motion.div
              style={glass.style}
              animate={{ scale: groupPressed ? 1 - squeeze / 100 : 1 }}
              transition={press}
              className={cn(GLASS, "relative overflow-hidden rounded-[1.4rem]")}
            >
              <GlassRim />
              {/* The title area is the drag handle; rows are for slide-to-select. */}
              <div className="relative cursor-grab px-4 pb-2 pt-3 text-center active:cursor-grabbing" onPointerDown={(e) => dragControls.start(e)}>
                <p id={headingId} className="text-xs font-semibold text-muted-foreground">{title}</p>
                {message && <p className="text-[11px] text-muted-foreground">{message}</p>}
              </div>
              {rows.slice(0, -1).map((r) => (
                <button
                  key={r.label}
                  type="button"
                  data-action
                  data-index={r.i}
                  onClick={(e) => {
                    // Pointer presses are handled on release; this is for keyboard activation.
                    if (e.detail === 0) close(r.label);
                  }}
                  className={cn(
                    "relative flex h-11 w-full items-center justify-center gap-2 border-t border-[color-mix(in_oklab,var(--foreground)_10%,transparent)] text-[15px] transition-colors duration-75 focus-visible:bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)] focus-visible:outline-none",
                    r.destructive ? "text-destructive" : "text-primary",
                    pressed === r.i && "bg-[color-mix(in_oklab,var(--foreground)_12%,transparent)]",
                  )}
                >
                  {r.icon}
                  {r.label}
                </button>
              ))}
            </motion.div>
            <motion.button
              type="button"
              data-action
              data-index={actions.length}
              style={glass.style}
              animate={{ scale: pressed === actions.length ? 1 - squeeze / 100 : 1 }}
              transition={press}
              onClick={(e) => {
                if (e.detail === 0) close();
              }}
              className={cn(
                GLASS,
                "relative h-12 w-full rounded-[1.4rem] text-[15px] font-semibold text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                pressed === actions.length && "bg-[color-mix(in_oklab,var(--card)_35%,transparent)]",
              )}
            >
              <GlassRim />
              {cancelLabel}
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
