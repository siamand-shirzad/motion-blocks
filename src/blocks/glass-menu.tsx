// Glass menu: an iOS 26 style Liquid Glass menu that morphs out of whatever
// opened it. With no children it is a round glass "more" button: tap it and
// the glass flows out of the button's corner into a menu (scale, radius and
// opacity on one spring, items cascading in). Wrap content instead and it is a
// context menu: press and hold (or right-click) and the content lifts toward
// you, scaling up with a deeper shadow, while the menu grows beneath it. Keep
// your finger down and slide onto an item to highlight it; let go to choose
// it, just like iOS.
// role="menu" with menuitems: Up/Down/Home/End move, Enter or Space choose,
// Escape or a tap outside closes and focus returns to the trigger. A held
// target is a focusable button too: Enter, Space, Shift+F10 or the context-menu
// key open it. The menu grows from the inline end, so it mirrors in RTL.

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Copy, Ellipsis, Flag, Pin, Reply, Trash2 } from "lucide-react";

import { cn } from "@/lib/cn";

// ---- Liquid glass kit (inlined so this file stays self-contained) ---------

function canRefract() {
  if (typeof CSS === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return CSS.supports("backdrop-filter", "url(#x)") && /Chrome\//.test(ua) && !/Firefox\//.test(ua);
}

/** Displacement map: neutral inside, a ramp at the rim that pulls the backdrop inward. Values are data, not colours. */
function edgeMap(w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2);
  const e = Math.max(4, Math.min(22, Math.min(w, h) * 0.28));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="r" x2="1"><stop offset="0" stop-color="rgb(255,0,0)"/><stop offset="1" stop-color="rgb(0,0,0)"/></linearGradient><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="rgb(0,255,0)"/><stop offset="1" stop-color="rgb(0,0,0)"/></linearGradient><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${e / 2.4}"/></filter></defs><rect width="${w}" height="${h}" fill="url(#r)"/><rect width="${w}" height="${h}" fill="url(#g)" style="mix-blend-mode:screen"/><rect x="${e}" y="${e}" width="${Math.max(0, w - 2 * e)}" height="${Math.max(0, h - 2 * e)}" rx="${Math.max(0, r - e)}" fill="rgb(128,128,128)" filter="url(#b)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function LiquidGlass({ radius, blur = 12, refraction = 40, tint, className }: { radius: number; blur?: number; refraction?: number; tint?: string; className?: string }) {
  const id = `lg${useId().replace(/[^\w-]/g, "")}`;
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [lens, setLens] = useState(false);
  useEffect(() => {
    setLens(canRefract());
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: Math.round(el.offsetWidth), h: Math.round(el.offsetHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const on = lens && refraction > 0 && box.w > 0 && box.h > 0;
  const blurFilter = `blur(${blur}px) saturate(1.8)`;
  return (
    <span ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0", className)} style={{ borderRadius: radius }}>
      {on && (
        <svg className="absolute size-0">
          <filter id={id} x="0" y="0" width={box.w} height={box.h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={edgeMap(box.w, box.h, radius)} x="0" y="0" width={box.w} height={box.h} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={refraction} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      <span className="absolute inset-0" style={{ borderRadius: radius, backdropFilter: blurFilter, WebkitBackdropFilter: blurFilter, background: tint ?? "color-mix(in oklch, var(--card) 32%, transparent)" }} />
      {on && <span className="absolute inset-0" style={{ borderRadius: radius, backdropFilter: `url(#${id})` }} />}
      <span
        className="absolute inset-0"
        style={{
          borderRadius: radius,
          padding: 1,
          background: "linear-gradient(135deg, color-mix(in oklch, var(--card) 95%, transparent), color-mix(in oklch, var(--card) 15%, transparent) 40%, transparent 60%, color-mix(in oklch, var(--card) 70%, transparent))",
          WebkitMask: "linear-gradient(black, black) content-box, linear-gradient(black, black)",
          WebkitMaskComposite: "xor",
          mask: "linear-gradient(black, black) content-box exclude, linear-gradient(black, black)",
        }}
      />
      <span className="absolute inset-0" style={{ borderRadius: radius, boxShadow: "inset 0 1px 1px color-mix(in oklch, var(--card) 60%, transparent), inset 0 -2px 6px color-mix(in oklch, var(--foreground) 6%, transparent)" }} />
    </span>
  );
}

// ---- Menu --------------------------------------------------------------------

export type GlassMenuItem = { id: string; label: string; icon?: ReactNode; destructive?: boolean };

export type GlassMenuProps = {
  items?: GlassMenuItem[];
  onSelect?: (item: GlassMenuItem) => void;
  /** Content to press and hold. Leave empty for a round "more" button. */
  children?: ReactNode;
  /** Accessible name of the trigger. */
  label?: string;
  /** How long to hold before the context menu opens, in ms. */
  holdDelay?: number;
  /** How lively the menu springs open, 0 (none) to 100. */
  bounce?: number;
  /** How far held content lifts toward you, 0–12 %. */
  lift?: number;
  /** Lensing strength of the rim in px (Chromium only). */
  refraction?: number;
  className?: string;
};

const DEFAULT_ITEMS: GlassMenuItem[] = [
  { id: "reply", label: "Reply", icon: <Reply /> },
  { id: "copy", label: "Copy", icon: <Copy /> },
  { id: "pin", label: "Pin", icon: <Pin /> },
  { id: "report", label: "Report", icon: <Flag /> },
  { id: "delete", label: "Delete", icon: <Trash2 />, destructive: true },
];

const MOVE_SLOP = 10;

export function GlassMenu({
  items = DEFAULT_ITEMS,
  onSelect,
  children,
  label = "More actions",
  holdDelay = 450,
  bounce = 35,
  lift = 5,
  refraction = 30,
  className,
}: GlassMenuProps) {
  const reduce = useReducedMotion();
  const menuId = useId();
  const contextual = children !== undefined;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [rtl, setRtl] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hold = useRef<{ timer?: number; id: number; x: number; y: number; opened: boolean } | null>(null);

  const spring = reduce ? { type: "spring" as const, stiffness: 600, damping: 60 } : { type: "spring" as const, stiffness: 420, damping: Math.max(16, 34 - bounce * 0.18) };

  const show = (focusFirst: boolean) => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
    setOpen(true);
    setActive(focusFirst ? 0 : -1);
    requestAnimationFrame(() => (focusFirst ? itemRefs.current[0]?.focus() : menu.current?.focus()));
  };
  const close = (refocus = true) => {
    setOpen(false);
    setActive(-1);
    if (refocus) trigger.current?.focus({ preventScroll: true });
  };
  const choose = (item: GlassMenuItem) => {
    onSelect?.(item);
    close();
  };

  // A tap anywhere else closes it.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  });
  useEffect(() => () => window.clearTimeout(hold.current?.timer), []);

  const onMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = items.length;
    let next: number | null = null;
    if (e.key === "ArrowDown") next = (active + 1) % n;
    else if (e.key === "ArrowUp") next = active <= 0 ? n - 1 : active - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      close(e.key === "Escape");
      return;
    }
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    itemRefs.current[next]?.focus();
  };

  // Press-and-hold for the contextual form, with slide-to-select.
  const itemAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-menu-index]");
    return el && menu.current?.contains(el) ? Number(el.dataset.menuIndex) : -1;
  };
  const onHoldDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (open) return;
    const timer = window.setTimeout(() => {
      if (!hold.current) return;
      hold.current.opened = true;
      show(false);
    }, holdDelay);
    hold.current = { timer, id: e.pointerId, x: e.clientX, y: e.clientY, opened: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onHoldMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    if (!h.opened) {
      if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > MOVE_SLOP) {
        window.clearTimeout(h.timer);
        hold.current = null;
      }
      return;
    }
    setActive(itemAt(e.clientX, e.clientY));
  };
  const onHoldUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    hold.current = null;
    if (!h || h.id !== e.pointerId) return;
    window.clearTimeout(h.timer);
    if (!h.opened) return;
    const i = itemAt(e.clientX, e.clientY);
    if (i >= 0) choose(items[i]);
  };

  const menuEl = (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={menu}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          // Grows out of the trigger's corner: a small round drop first, then a full menu. (No fade on the
          // way in: opacity below 1 would cut the glass off from the backdrop it blurs.)
          initial={{ scale: 0.25, borderRadius: 40 }}
          animate={{ scale: 1, borderRadius: 22 }}
          exit={{ opacity: 0, scale: 0.4, borderRadius: 40, transition: { type: "spring", stiffness: 520, damping: 44 } }}
          transition={spring}
          style={{ originX: contextual === rtl ? 1 : 0, originY: 0 }}
          className={cn("absolute end-0 top-full z-30 mt-2 w-52 p-1.5 text-foreground shadow-raised outline-none", contextual && "end-auto start-0")}
        >
          <LiquidGlass radius={22} blur={20} refraction={refraction} tint="color-mix(in oklch, var(--card) 58%, transparent)" />
          {items.map((item, i) => (
            <motion.button
              key={item.id}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={i === active ? 0 : -1}
              data-menu-index={i}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: reduce ? 0 : 0.03 + i * 0.025 }}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(item)}
              className={cn(
                "relative flex h-10 w-full items-center gap-3 rounded-[14px] px-3 text-start text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                item.destructive ? "text-destructive" : "text-foreground",
                i === active && "bg-foreground/10",
              )}
            >
              <span className="flex-1">{item.label}</span>
              {item.icon && <span className="flex opacity-85 [&_svg]:size-4">{item.icon}</span>}
            </motion.button>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (contextual) {
    return (
      <div ref={root} className={cn("relative inline-block", className)}>
        <motion.div
          ref={(el) => {
            trigger.current = el;
          }}
          role="button"
          tabIndex={0}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-label={label}
          animate={{ scale: open ? 1 + lift / 100 : 1 }}
          whileTap={open ? undefined : { scale: 0.97 }}
          transition={spring}
          onPointerDown={onHoldDown}
          onPointerMove={onHoldMove}
          onPointerUp={onHoldUp}
          onPointerCancel={() => {
            window.clearTimeout(hold.current?.timer);
            hold.current = null;
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            if (!open) show(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " " || e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) {
              e.preventDefault();
              show(true);
            }
          }}
          className={cn(
            "relative cursor-default touch-manipulation select-none rounded-2xl outline-none transition-shadow duration-300 [-webkit-touch-callout:none] focus-visible:ring-[3px] focus-visible:ring-ring/50",
            open && "shadow-raised",
          )}
        >
          {children}
        </motion.div>
        {menuEl}
      </div>
    );
  }

  return (
    <div ref={root} className={cn("relative inline-block", className)}>
      <motion.button
        ref={(el) => {
          trigger.current = el;
        }}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? close() : show(false))}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            show(true);
          }
        }}
        whileTap={{ scale: 0.9 }}
        transition={spring}
        className="relative flex size-11 items-center justify-center rounded-full text-foreground shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <LiquidGlass radius={999} blur={14} refraction={refraction} />
        <Ellipsis className="relative size-5" />
      </motion.button>
      {menuEl}
    </div>
  );
}
