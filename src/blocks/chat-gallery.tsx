// Chat gallery: the media album you see in a chat bubble, and the viewer it opens
// into. The album lays out 1 to 4 pictures as a tidy grid (a fifth and beyond
// fold into a "+N" tile). Press a tile and the picture flies to full screen as
// one shared element (the thumbnail and the big picture are the same layout
// item), then swipe it sideways or use the arrow keys to move through the set;
// a flick past a threshold turns the page, otherwise it springs back. The thumbs
// strip follows, a counter and caption sit on top, and Escape, the close button
// or a vertical drag-down dismisses.
//
// The pictures are drawn with SVG (gradients, a sun and ridges) so the block
// needs no image files; swap <Picture> for an <img> in your app.
//
// Accessibility: the viewer is a modal dialog: focus moves in and is trapped,
// the page behind stops scrolling, focus returns to the tile on close, and
// buttons carry labels. Left/Right in RTL still mean previous/next in reading
// order (Right = previous).

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type GalleryItem = { id: string; caption?: string; /** Hue 0-360 for the generated picture. */ hue: number; /** Picture style. */ scene?: "dunes" | "ridge" | "sun" | "stripes" };

export type ChatGalleryProps = {
  items?: GalleryItem[];
  /** Album width in px. */
  width?: number;
  /** Pixels you must drag to turn the page. */
  swipeDistance?: number;
  sender?: string;
  className?: string;
};

function Picture({ item, className }: { item: GalleryItem; className?: string }) {
  const { hue, scene = "sun", id } = item;
  const a = `oklch(0.82 0.12 ${hue})`;
  const b = `oklch(0.5 0.17 ${(hue + 50) % 360})`;
  const c = `oklch(0.3 0.09 ${(hue + 80) % 360})`;
  const g = `g-${id}`;
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={cn("size-full", className)} aria-hidden>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#${g})`} />
      {scene === "sun" && (
        <>
          <circle cx="290" cy="95" r="46" fill="oklch(0.98 0.03 90)" opacity=".85" />
          <path d="M0 230 Q90 170 190 225 T400 205 V300 H0Z" fill={c} opacity=".8" />
        </>
      )}
      {scene === "ridge" && (
        <>
          <path d="M0 250 L110 120 L180 200 L270 70 L400 250Z" fill={c} opacity=".75" />
          <path d="M0 300 L90 215 L200 285 L320 190 L400 270 V300Z" fill={c} />
        </>
      )}
      {scene === "dunes" && (
        <>
          <path d="M0 200 Q100 130 210 195 T400 160 V300 H0Z" fill={c} opacity=".55" />
          <path d="M0 255 Q130 190 260 250 T400 235 V300 H0Z" fill={c} opacity=".9" />
        </>
      )}
      {scene === "stripes" && Array.from({ length: 6 }, (_, i) => <rect key={i} x={-20 + i * 80} y="0" width="38" height="300" fill={c} opacity={0.12 + (i % 3) * 0.08} transform="skewX(-14)" />)}
    </svg>
  );
}

export function ChatGallery({ items = [], width = 260, swipeDistance = 70, sender, className }: ChatGalleryProps) {
  const [open, setOpen] = useState<number | null>(null);
  const [shared, setShared] = useState(true); // layout animation only while still on the opened picture
  const [dir, setDir] = useState(0);
  const origin = useRef<HTMLElement | null>(null);
  const dialog = useRef<HTMLDivElement>(null);

  const show = items.slice(0, 4);
  const extra = items.length - 4;

  const go = useCallback(
    (to: number) => {
      setOpen((cur) => {
        if (cur === null || to < 0 || to >= items.length || to === cur) return cur;
        setDir(to > cur ? 1 : -1);
        setShared(false);
        return to;
      });
    },
    [items.length],
  );
  const close = useCallback(() => {
    setOpen(null);
    origin.current?.focus();
  }, []);

  // Modal behaviour: stop page scroll, trap focus, keyboard control.
  useEffect(() => {
    if (open === null) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      const rtl = dialog.current ? getComputedStyle(dialog.current).direction === "rtl" : false;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go((open ?? 0) + (rtl ? -1 : 1));
      else if (e.key === "ArrowLeft") go((open ?? 0) + (rtl ? 1 : -1));
      else if (e.key === "Tab" && dialog.current) {
        const f = Array.from(dialog.current.querySelectorAll<HTMLElement>("button:not([disabled])"));
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
        else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
      }
    };
    window.addEventListener("keydown", key);
    dialog.current?.querySelector<HTMLElement>("button")?.focus();
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = prev;
    };
  }, [open, close, go]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (open === null) return;
    const rtl = dialog.current ? getComputedStyle(dialog.current).direction === "rtl" : false;
    const dx = info.offset.x + info.velocity.x * 0.15;
    if (info.offset.y > 120) return close();
    if (Math.abs(dx) > swipeDistance) go(open + (dx < 0 ? 1 : -1) * (rtl ? -1 : 1));
  };

  const tile = (item: GalleryItem, i: number, cls: string) => (
    <button
      key={item.id}
      type="button"
      aria-label={`Open picture ${i + 1} of ${items.length}${item.caption ? `: ${item.caption}` : ""}`}
      onClick={(e) => {
        origin.current = e.currentTarget;
        setShared(true);
        setDir(0);
        setOpen(i);
      }}
      className={cn("relative overflow-hidden bg-muted outline-none transition-[filter] duration-150 hover:brightness-110 focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring/60 active:brightness-95", cls)}
    >
      <motion.div layoutId={shared || open !== i ? `pic-${item.id}` : undefined} className="size-full" style={{ opacity: open === i ? 0 : 1 }}>
        <Picture item={item} />
      </motion.div>
      {i === 3 && extra > 0 && <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-xl font-semibold text-white">+{extra}</span>}
    </button>
  );

  const n = show.length;
  const grid =
    n === 1 ? "grid-cols-1 aspect-[4/3]" : n === 2 ? "grid-cols-2 aspect-[2/1.3]" : n === 3 ? "grid-cols-2 grid-rows-2 aspect-[4/3]" : "grid-cols-2 grid-rows-2 aspect-square";

  const current = open !== null ? items[open] : null;

  return (
    <div className={cn("rounded-2xl rounded-es-md border bg-card p-1 shadow-card", className)} style={{ width }}>
      {sender && <p className="px-2 pb-1 pt-1 text-[11px] font-medium text-primary">{sender}</p>}
      <div className={cn("grid gap-0.5 overflow-hidden rounded-xl", grid)}>
        {show.map((it, i) => tile(it, i, n === 3 && i === 0 ? "row-span-2" : ""))}
      </div>
      <p className="px-2 py-1 text-[11px] text-muted-foreground tabular-nums">{items.length} photos</p>

      <AnimatePresence>
        {current && open !== null && (
          <motion.div
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-label={`Photo ${open + 1} of ${items.length}`}
            className="fixed inset-0 z-[100] flex flex-col bg-black/90 text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <header className="flex items-center justify-between p-3">
              <button type="button" aria-label="Close viewer" onClick={close} className="flex size-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/60">
                <X className="size-5" />
              </button>
              <p className="text-sm tabular-nums text-white/80">{open + 1} / {items.length}</p>
              <span className="size-11" />
            </header>

            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-2">
              <button type="button" aria-label="Previous photo" disabled={open === 0} onClick={() => go(open - 1)} className="absolute start-2 z-10 flex size-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/60 disabled:opacity-0 max-sm:hidden rtl:rotate-180">
                <ChevronLeft className="size-5" />
              </button>
              <AnimatePresence initial={false} custom={dir} mode="popLayout">
                <motion.div
                  key={current.id}
                  layoutId={shared ? `pic-${current.id}` : undefined}
                  custom={dir}
                  variants={{
                    enter: (d: number) => ({ x: d * 120, opacity: 0, scale: 0.96 }),
                    center: { x: 0, opacity: 1, scale: 1 },
                    exit: (d: number) => ({ x: d * -120, opacity: 0, scale: 0.96 }),
                  }}
                  initial={shared ? false : "enter"}
                  animate="center"
                  exit="exit"
                  transition={{ type: "spring", stiffness: 380, damping: 36 }}
                  drag
                  dragSnapToOrigin
                  dragElastic={0.4}
                  dragMomentum={false}
                  onDragEnd={onDragEnd}
                  className="aspect-[4/3] max-h-full w-full max-w-2xl cursor-grab touch-none overflow-hidden rounded-xl active:cursor-grabbing"
                >
                  <Picture item={current} />
                </motion.div>
              </AnimatePresence>
              <button type="button" aria-label="Next photo" disabled={open === items.length - 1} onClick={() => go(open + 1)} className="absolute end-2 z-10 flex size-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/60 disabled:opacity-0 max-sm:hidden rtl:rotate-180">
                <ChevronRight className="size-5" />
              </button>
            </div>

            <footer className="flex flex-col items-center gap-3 p-3">
              <p className="h-5 text-sm text-white/90">{current.caption}</p>
              <div className="flex gap-1.5">
                {items.map((it, i) => (
                  <button
                    key={it.id}
                    type="button"
                    aria-label={`Show photo ${i + 1}`}
                    aria-current={i === open}
                    onClick={() => go(i)}
                    className={cn("size-11 overflow-hidden rounded-lg ring-offset-2 ring-offset-black transition-[opacity,transform] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white", i === open ? "scale-105 opacity-100 ring-2 ring-white" : "opacity-50 hover:opacity-80")}
                  >
                    <Picture item={it} />
                  </button>
                ))}
              </div>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
