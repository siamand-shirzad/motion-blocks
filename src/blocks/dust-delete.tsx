// Dust delete: a list where deleting a row makes it crumble into dust. A
// soft edge sweeps across the row from the inline start, and as it passes,
// the row dissolves into specks (dark where the text and icon were, faint
// where the background was) that drift up and away before the gap closes.
// The specks are drawn on one canvas over the list, coloured from the theme
// variables. Each delete button is labelled with its row; with reduced
// motion the row simply fades and collapses.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { FileText, RotateCcw, Trash } from "lucide-react";

import { cn } from "@/lib/cn";

export type DustItem = { id: string; title: string; meta?: string; icon?: ReactNode };

export type DustDeleteProps = {
  items?: DustItem[];
  onDelete?: (id: string) => void;
  /** Size of each speck, in px. */
  grain?: number;
  /** How long the dissolve sweep takes, in ms. */
  duration?: number;
  /** How far the dust drifts, 0 to 100. */
  drift?: number;
  className?: string;
};

type Speck = { x: number; y: number; vx: number; vy: number; release: number; life: number; color: string; alpha: number; size: number };

const DEFAULT_ITEMS: DustItem[] = [
  { id: "1", title: "Q3 board deck.key", meta: "12.4 MB · edited yesterday" },
  { id: "2", title: "Brand guidelines v2.pdf", meta: "3.1 MB · edited 3 days ago" },
  { id: "3", title: "Interview notes.md", meta: "18 KB · edited last week" },
  { id: "4", title: "Old pricing (draft).xlsx", meta: "240 KB · edited in March" },
];

const PAD = 48; // canvas bleed around the list so dust can drift out of it

export function DustDelete({ items: given, onDelete, grain = 3, duration = 900, drift = 50, className }: DustDeleteProps) {
  const [local, setLocal] = useState(DEFAULT_ITEMS);
  const items = given ?? local;
  const [dying, setDying] = useState<Set<string>>(() => new Set());
  const reduce = useReducedMotion();

  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());
  const specks = useRef<Speck[]>([]);
  const frame = useRef(0);
  const size = useRef({ w: 0, h: 0 });

  // Keep the canvas matched to the list, at device resolution.
  useLayoutEffect(() => {
    const el = wrap.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = el.offsetWidth + PAD * 2;
      const h = el.offsetHeight + PAD * 2;
      size.current = { w, h };
      cv.width = w * dpr;
      cv.height = h * dpr;
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const timers = useRef<number[]>([]);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      timers.current.forEach((t) => window.clearTimeout(t));
    },
    [],
  );

  const draw = () => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const now = performance.now();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.current.w, size.current.h);
    specks.current = specks.current.filter((s) => now - s.release < s.life);
    for (const s of specks.current) {
      const age = now - s.release;
      if (age < 0) continue;
      const k = age / s.life;
      // Ease out: specks leave fast and settle as they fade.
      const travel = (1 - (1 - k) ** 2) * s.life;
      ctx.globalAlpha = s.alpha * (1 - k);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x + s.vx * travel, s.y + s.vy * travel, s.size, s.size);
    }
    frame.current = specks.current.length ? requestAnimationFrame(draw) : 0;
  };

  const remove = (id: string) => {
    if (!given) setLocal((l) => l.filter((i) => i.id !== id));
    onDelete?.(id);
    setDying((d) => {
      const n = new Set(d);
      n.delete(id);
      return n;
    });
  };

  const crumble = (id: string) => {
    if (dying.has(id)) return;
    setDying((d) => new Set(d).add(id));
    const row = rows.current.get(id);
    const box = wrap.current;
    if (reduce || !row || !box || !canvas.current) {
      timers.current.push(window.setTimeout(() => remove(id), reduce ? 200 : duration));
      return;
    }
    const css = getComputedStyle(box);
    const rtl = css.direction === "rtl";
    const colors = {
      fg: css.getPropertyValue("--foreground").trim(),
      muted: css.getPropertyValue("--muted-foreground").trim(),
      icon: css.getPropertyValue("--primary").trim(),
    };
    const origin = box.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    // Where the ink is: text and icon boxes get dense, dark dust; the rest a light sprinkle.
    const inks = Array.from(row.querySelectorAll<HTMLElement>("[data-dust]")).map((el) => ({ rect: el.getBoundingClientRect(), kind: el.dataset.dust as "fg" | "muted" | "icon" }));
    const now = performance.now();
    const spread = 0.02 + drift * 0.0009;
    for (let y = r.top; y < r.bottom; y += grain) {
      for (let x = r.left; x < r.right; x += grain) {
        const ink = inks.find((i) => x >= i.rect.left && x <= i.rect.right && y >= i.rect.top && y <= i.rect.bottom);
        if (!ink && Math.random() > 0.3) continue;
        if (ink && Math.random() > 0.75) continue;
        const along = (x - r.left) / r.width;
        const t = rtl ? 1 - along : along;
        const away = rtl ? -1 : 1;
        specks.current.push({
          x: x - origin.left + PAD,
          y: y - origin.top + PAD,
          vx: away * (0.3 + Math.random()) * spread,
          vy: -(0.2 + Math.random() * 0.9) * spread,
          release: now + t * duration * 0.85 + Math.random() * 80,
          life: 600 + Math.random() * 700,
          color: ink ? colors[ink.kind] : colors.muted,
          alpha: ink ? 0.55 + Math.random() * 0.45 : 0.18 + Math.random() * 0.2,
          size: grain * (0.6 + Math.random() * 0.6),
        });
      }
    }
    if (!frame.current) frame.current = requestAnimationFrame(draw);
    timers.current.push(window.setTimeout(() => remove(id), duration));
  };

  return (
    <div ref={wrap} className={cn("relative w-80 max-w-full", className)}>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute z-10" style={{ top: -PAD, insetInlineStart: -PAD }} />
      <ul className="flex flex-col" aria-label="Files">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <DustRow
              key={item.id}
              item={item}
              dying={dying.has(item.id)}
              duration={reduce ? 200 : duration}
              register={(el) => (el ? rows.current.set(item.id, el) : rows.current.delete(item.id))}
              onDelete={() => crumble(item.id)}
            />
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}

function DustRow({ item, dying, duration, register, onDelete }: { item: DustItem; dying: boolean; duration: number; register: (el: HTMLLIElement | null) => void; onDelete: () => void }) {
  // 0 → 1 as the dissolving edge crosses the row; it masks the real row away in step with the dust.
  const sweep = useMotionValue(0);
  const [rtl, setRtl] = useState(false);
  const self = useRef<HTMLLIElement | null>(null);
  useEffect(() => {
    if (!dying) return;
    if (self.current) setRtl(getComputedStyle(self.current).direction === "rtl");
    const controls = animate(sweep, 1, { duration: duration / 1000, ease: "linear" });
    return () => controls.stop();
  }, [dying, duration, sweep]);
  const mask = useTransform(sweep, (s) => {
    const edge = s * 120 - 10;
    return `linear-gradient(to ${rtl ? "left" : "right"}, transparent ${edge}%, black ${edge + 10}%)`;
  });

  return (
    <motion.li
      ref={(el) => {
        self.current = el;
        register(el);
      }}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0, transition: { type: "spring", stiffness: 380, damping: 36 } }}
      className="overflow-hidden"
    >
      <motion.div
        style={{ maskImage: dying ? mask : undefined, WebkitMaskImage: dying ? mask : undefined }}
        className="my-1 flex items-center gap-3 rounded-xl border bg-card p-2.5 shadow-card"
      >
        <span data-dust="icon" aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
          {item.icon ?? <FileText className="size-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            <span data-dust="fg">{item.title}</span>
          </p>
          {item.meta && (
            <p className="truncate text-xs text-muted-foreground">
              <span data-dust="muted">{item.meta}</span>
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label={`Delete ${item.title}`}
          disabled={dying}
          onClick={onDelete}
          className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-destructive focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Trash className="size-4" />
        </button>
      </motion.div>
    </motion.li>
  );
}

/** A small "Restore" button for demos and empty states. */
export function DustRestore({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <RotateCcw className="size-4" /> Restore files
    </button>
  );
}
