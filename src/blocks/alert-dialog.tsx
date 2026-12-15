// Alert dialog: the iOS alert in Liquid Glass. It arrives the way iOS alerts
// do, scaling down from slightly too big (1.15 → 1) on a quick spring while
// the screen dims, and leaves by fading and shrinking a touch. The buttons
// share one glass panel: pressing highlights a button and squeezes the panel,
// and you can slide across to the other button before lifting (lift outside
// to cancel the press). It is role="alertdialog" with a label and a
// description; focus starts on the safe button, Tab and arrows move between
// the two, Escape cancels, and focus returns to the trigger.

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Trash } from "lucide-react";

import { cn } from "@/lib/cn";

export type AlertDialogProps = {
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Whether the confirm action is destructive (shown in red). */
  destructive?: boolean;
  /** Side by side (iOS default for two buttons) or stacked. */
  layout?: "horizontal" | "stacked";
  /** Overshoot as the alert lands, 0 (none) to 100. */
  bounce?: number;
  /** Strength of the glass refraction lens in px (Chromium only). */
  refraction?: number;
  onConfirm?: () => void;
  className?: string;
};

/** Liquid Glass: blur + saturate everywhere, plus an SVG displacement lens where backdrop-filter accepts url(). */
function useGlass(strength: number) {
  const id = `glass-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [lens, setLens] = useState(false);
  useEffect(() => {
    setLens(typeof CSS !== "undefined" && CSS.supports("backdrop-filter", `url(#${id})`) && /Chrome\//.test(navigator.userAgent));
  }, [id]);
  const base = "blur(20px) saturate(190%)";
  const svg = (
    <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.011 0.015" numOctaves={2} seed={12} result="noise" />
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

const GLASS = "[--rim:color-mix(in_oklab,var(--card)_90%,transparent)] dark:[--rim:color-mix(in_oklab,var(--foreground)_24%,transparent)] bg-[color-mix(in_oklab,var(--card)_62%,transparent)] shadow-raised";

const ALBUM_TILES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--primary)"];

export function AlertDialog({
  title = "Delete “Lisbon 2026”?",
  message = "The album will be removed from all your devices. The 214 photos in it stay in your library.",
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  destructive = true,
  layout = "horizontal",
  bounce = 30,
  refraction = 20,
  onConfirm,
  className,
}: AlertDialogProps) {
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [pressed, setPressed] = useState<"cancel" | "confirm" | null>(null);
  const reduce = useReducedMotion();
  const glass = useGlass(refraction);
  const titleId = useId();
  const descId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const cancelBtn = useRef<HTMLButtonElement>(null);
  const confirmBtn = useRef<HTMLButtonElement>(null);
  const tracking = useRef(false);

  useEffect(() => {
    if (open) requestAnimationFrame(() => cancelBtn.current?.focus());
  }, [open]);

  const close = (confirmed: boolean) => {
    setOpen(false);
    setPressed(null);
    if (confirmed) {
      setDeleted(true);
      onConfirm?.();
    }
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };

  const which = (e: ReactPointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-choice]");
    return (el?.dataset.choice as "cancel" | "confirm" | undefined) ?? null;
  };

  const spring = reduce ? { type: "spring" as const, stiffness: 500, damping: 50 } : { type: "spring" as const, stiffness: 520, damping: Math.max(16, 34 - bounce * 0.18) };
  const btn = "relative flex h-11 flex-1 items-center justify-center text-[15px] transition-colors duration-75 focus-visible:bg-[color-mix(in_oklab,var(--foreground)_9%,transparent)] focus-visible:outline-none";
  const pressBg = "bg-[color-mix(in_oklab,var(--foreground)_13%,transparent)]";

  return (
    <div className={cn("relative isolate flex h-72 w-[19rem] flex-col overflow-hidden rounded-[2rem] bg-background p-4 shadow-raised", className)}>
      {glass.svg}
      <p className="text-xs font-semibold text-muted-foreground">Albums</p>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {[
          { name: "Lisbon 2026", count: 214, hue: 0, gone: deleted },
          { name: "Family", count: 1083, hue: 2, gone: false },
        ].map((a) => (
          <motion.div key={a.name} animate={{ opacity: a.gone ? 0.25 : 1, scale: a.gone ? 0.94 : 1 }} transition={spring}>
            <div className="grid aspect-square grid-cols-3 gap-0.5 overflow-hidden rounded-xl">
              {ALBUM_TILES.concat(ALBUM_TILES.slice(0, 3)).map((c, i) => (
                <span key={i} style={{ background: `linear-gradient(${40 * (i + a.hue)}deg, ${c}, ${ALBUM_TILES[(i + 2 + a.hue) % ALBUM_TILES.length]})` }} />
              ))}
            </div>
            <p className="mt-1 truncate text-xs font-medium">{a.name}</p>
            <p className="text-[10px] text-muted-foreground">{a.gone ? "Deleted" : a.count.toLocaleString("en-US")}</p>
          </motion.div>
        ))}
      </div>
      <div className="mt-auto flex justify-center">
        <motion.button
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          whileTap={{ scale: 0.95 }}
          onClick={() => (deleted ? setDeleted(false) : setOpen(true))}
          className="flex h-10 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium text-destructive shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[undo=true]:text-primary"
          data-undo={deleted}
        >
          {deleted ? "Undo" : (
            <>
              <Trash className="size-4" /> Delete Album
            </>
          )}
        </motion.button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            key="scrim"
            aria-hidden
            className="absolute inset-0 bg-[color-mix(in_oklab,var(--foreground)_32%,transparent)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
        )}
        {open && (
          <div key="center" className="absolute inset-0 flex items-center justify-center p-6">
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={titleId}
              aria-describedby={descId}
              style={glass.style}
              className={cn(GLASS, "relative w-64 touch-none select-none overflow-hidden rounded-[1.4rem]")}
              initial={{ opacity: 0, scale: 1.15 }}
              animate={{ opacity: 1, scale: pressed ? 0.985 : 1 }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.16 } }}
              transition={spring}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  close(false);
                } else if (["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
                  e.preventDefault();
                  (document.activeElement === cancelBtn.current ? confirmBtn : cancelBtn).current?.focus();
                }
              }}
              onPointerDown={(e) => {
                tracking.current = true;
                setPressed(which(e));
              }}
              onPointerMove={(e) => {
                if (tracking.current) setPressed(which(e));
              }}
              onPointerUp={(e) => {
                if (!tracking.current) return;
                tracking.current = false;
                const choice = which(e);
                setPressed(null);
                if (choice) close(choice === "confirm");
              }}
              onPointerLeave={() => setPressed(null)}
              onPointerCancel={() => {
                tracking.current = false;
                setPressed(null);
              }}
            >
              <GlassRim />
              <div className="relative px-5 pb-4 pt-5 text-center">
                <h2 id={titleId} className="text-[15px] font-semibold leading-snug">{title}</h2>
                <p id={descId} className="mt-1 text-xs leading-relaxed text-muted-foreground">{message}</p>
              </div>
              <div className={cn("relative flex border-t border-[color-mix(in_oklab,var(--foreground)_12%,transparent)]", layout === "stacked" ? "flex-col-reverse" : "flex-row")}>
                <button
                  ref={cancelBtn}
                  type="button"
                  data-choice="cancel"
                  onClick={(e) => e.detail === 0 && close(false)}
                  className={cn(btn, "font-semibold text-primary", pressed === "cancel" && pressBg)}
                >
                  {cancelLabel}
                </button>
                <span aria-hidden className={cn("shrink-0 bg-[color-mix(in_oklab,var(--foreground)_12%,transparent)]", layout === "stacked" ? "h-px w-full" : "w-px")} />
                <button
                  ref={confirmBtn}
                  type="button"
                  data-choice="confirm"
                  onClick={(e) => e.detail === 0 && close(true)}
                  className={cn(btn, destructive ? "text-destructive" : "text-primary", pressed === "confirm" && pressBg)}
                >
                  {confirmLabel}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
