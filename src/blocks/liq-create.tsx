// Liquid create: a filled "Create" pill that, when pressed, pours itself into a
// menu. The pill and the menu are one liquid surface drawn under an SVG "goo"
// filter (blur + alpha threshold), so as the body stretches open a few drops run
// ahead of the edge and fuse back into it; closing sucks them back into the pill.
// Text and icons sit in an unfiltered layer above the liquid, so they stay crisp.
// Items take an `href` (rendered as a real <a>) or an `onSelect` callback.
// Accessibility: the pill is a button with aria-haspopup="menu"; the open menu is
// role="menu" with arrow-key roving focus, Escape or a press outside closes it and
// returns focus to the pill. Under reduced motion the goo and drops are skipped.

import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentType, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Plus, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type LiqCreateItem = {
  label: string;
  description?: string;
  icon: ComponentType<{ className?: string }>;
  href?: string;
  onSelect?: () => void;
};

export type LiqCreateProps = {
  label?: string;
  items?: LiqCreateItem[];
  /** Which inline edge the menu grows from. */
  align?: "start" | "end";
  /** Strength of the liquid effect: blur radius of the goo filter, in px. */
  goo?: number;
  /** How lively the surface settles, 0 (none) to 100. */
  bounce?: number;
  /** Width of the open menu in px. */
  menuWidth?: number;
  className?: string;
};

const PAD = 28; // room around the liquid so the blur is never clipped

export function LiqCreate({
  label = "Create",
  items = [],
  align = "start",
  goo = 9,
  bounce = 35,
  menuWidth = 256,
  className,
}: LiqCreateProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `liq-goo-${uid}`;
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const [pillSize, setPillSize] = useState({ w: 112, h: 40 });
  const [menuH, setMenuH] = useState(220);
  const [rtl, setRtl] = useState(false);

  // Measure the pill and the menu content so the liquid knows both shapes.
  useLayoutEffect(() => {
    const measure = () => {
      if (pill.current) setPillSize({ w: pill.current.offsetWidth, h: pill.current.offsetHeight });
      if (content.current) setMenuH(content.current.offsetHeight);
      if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (pill.current) ro.observe(pill.current);
    if (content.current) ro.observe(content.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => itemRefs.current[0]?.focus(), reduce ? 0 : 120);
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      pill.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open, reduce]);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) pill.current?.focus();
  };

  const onMenuKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const list = itemRefs.current.filter(Boolean) as HTMLElement[];
    const at = list.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => {
      e.preventDefault();
      list[(i + list.length) % list.length]?.focus();
    };
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(list.length - 1);
    else if (e.key === "Tab") close(false);
  };

  const damping = 30 - bounce * 0.17;
  const body = { type: "spring", stiffness: open ? 300 : 420, damping, mass: 1 } as const;
  const w = open ? menuWidth : pillSize.w;
  const h = open ? menuH : pillSize.h;
  const side = align === "end" ? { insetInlineEnd: -PAD } : { insetInlineStart: -PAD };
  const edge = align === "end" ? { insetInlineEnd: PAD } : { insetInlineStart: PAD };

  // Drops that run ahead of the opening edge, then merge into the body.
  const drops = [
    { size: 22, x: 0.32, y: 0.52, delay: 0 },
    { size: 18, x: 0.66, y: 0.74, delay: 0.04 },
    { size: 14, x: 0.22, y: 0.92, delay: 0.08 },
  ];

  return (
    <div ref={root} className={cn("relative inline-flex", className)}>
      <svg aria-hidden width="0" height="0" className="absolute">
        <defs>
          <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation={goo} result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      {/* Liquid layer: one solid fill, filtered. */}
      <div
        aria-hidden
        className="pointer-events-none absolute z-40"
        style={{
          top: -PAD,
          ...side,
          width: Math.max(menuWidth, pillSize.w) + PAD * 2,
          height: Math.max(menuH, pillSize.h) + PAD * 2,
          filter: reduce || goo === 0 ? "drop-shadow(0 10px 18px color-mix(in oklch, var(--foreground) 18%, transparent))" : `url(#${filterId}) drop-shadow(0 10px 18px color-mix(in oklch, var(--foreground) 18%, transparent))`,
        }}
      >
        <motion.div
          className="absolute bg-primary"
          style={{ top: PAD, ...edge }}
          initial={false}
          animate={{ width: w, height: h, borderRadius: open ? 22 : pillSize.h / 2 }}
          transition={reduce ? { duration: 0 } : body}
        />
        {!reduce &&
          drops.map((d, i) => {
            const restX = pillSize.w / 2 - d.size / 2;
            const restY = pillSize.h / 2 - d.size / 2;
            return (
              <motion.span
                key={i}
                className="absolute rounded-full bg-primary"
                style={{ top: PAD, ...edge, width: d.size, height: d.size }}
                initial={false}
                animate={{
                  x: (align === "end" ? -1 : 1) * (open ? menuWidth * d.x - d.size / 2 : restX) * (rtl ? -1 : 1),
                  y: open ? menuH * d.y - d.size / 2 : restY,
                  scale: open ? 1 : 0.6,
                }}
                transition={{
                  type: "spring",
                  stiffness: open ? 520 : 200,
                  damping: open ? 22 : 20,
                  delay: open ? d.delay : 0.02 * (drops.length - i),
                }}
              />
            );
          })}
      </div>

      {/* The pill: a real button; its fill is drawn by the liquid layer below it. */}
      <button
        ref={pill}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        tabIndex={open ? -1 : 0}
        className={cn(
          "relative z-50 inline-flex h-10 select-none items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap text-primary-foreground transition-opacity focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          open && "pointer-events-none opacity-0",
        )}
      >
        <motion.span animate={{ rotate: open ? 45 : 0 }} className="inline-flex">
          <Plus className="size-4" strokeWidth={2.4} />
        </motion.span>
        {label}
      </button>

      {/* Crisp content layer above the liquid. */}
      <div
        ref={content}
        role="menu"
        aria-label={label}
        inert={!open}
        onKeyDown={onMenuKey}
        className={cn("absolute top-0 z-50 flex flex-col p-1.5 text-primary-foreground", align === "end" ? "end-0" : "start-0", !open && "pointer-events-none")}
        style={{ width: menuWidth, visibility: open ? "visible" : "hidden", transitionProperty: "visibility", transitionDelay: open ? "0ms" : "220ms" }}
      >
        <motion.div
          initial={false}
          animate={{ opacity: open ? 1 : 0 }}
          transition={{ duration: 0.12, delay: open ? 0.08 : 0 }}
          className="flex items-center justify-between ps-3 pe-0.5 pt-0.5 pb-1"
        >
          <span className="text-sm font-semibold">{label}</span>
          <button
            type="button"
            aria-label="Close"
            onClick={() => close()}
            className="flex size-10 items-center justify-center rounded-full text-primary-foreground/80 transition-colors hover:bg-primary-foreground/15 hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-foreground/50"
          >
            <X className="size-4" />
          </button>
        </motion.div>
        {items.map((item, i) => {
          const Icon = item.icon;
          const cls =
            "flex min-h-11 w-full items-center gap-3 rounded-[14px] px-2 py-1.5 text-start outline-none transition-colors hover:bg-primary-foreground/12 focus-visible:bg-primary-foreground/15";
          const inner = (
            <>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-primary-foreground/15">
                <Icon className="size-4" />
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="text-sm font-medium">{item.label}</span>
                {item.description && <span className="truncate text-xs text-primary-foreground/70">{item.description}</span>}
              </span>
            </>
          );
          const select = () => {
            item.onSelect?.();
            close();
          };
          return (
            <motion.div
              key={item.label}
              initial={false}
              animate={open ? { opacity: 1, y: 0, filter: "blur(0px)" } : { opacity: 0, y: -6, filter: "blur(2px)" }}
              transition={{ duration: 0.18, delay: open ? 0.1 + i * 0.035 : 0 }}
            >
              {item.href ? (
                <a ref={(el) => { itemRefs.current[i] = el; }} role="menuitem" href={item.href} tabIndex={-1} onClick={select} className={cls}>
                  {inner}
                </a>
              ) : (
                <button ref={(el) => { itemRefs.current[i] = el; }} type="button" role="menuitem" tabIndex={-1} onClick={select} className={cls}>
                  {inner}
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
