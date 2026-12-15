// Glass search: the iOS 26 search control. At rest it is a round Liquid Glass
// button; tap it and the glass flows open into a full search field (a spring
// with a little overshoot, so it stretches like liquid), while a round close
// button buds off its end and separates, like a droplet splitting in two.
// Suggestions appear on a glass sheet below and filter as you type.
// The field is a combobox: Up/Down move through suggestions, Enter picks,
// Escape (or the close button) folds it back into the button and returns
// focus there. Layout uses logical sides, so it mirrors in RTL.

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Clock, Mic, Search, X } from "lucide-react";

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
    // This glass morphs in width, so rebuild the displacement map once the size settles, not every frame
    // (until then the old map is stretched to fit, which reads fine mid-morph).
    let timer = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setBox({ w: Math.round(el.offsetWidth), h: Math.round(el.offsetHeight) }), 90);
    });
    ro.observe(el);
    return () => {
      window.clearTimeout(timer);
      ro.disconnect();
    };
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

// ---- Search ------------------------------------------------------------------

export type GlassSearchProps = {
  placeholder?: string;
  /** Recent searches or suggestions shown under the open field. */
  suggestions?: string[];
  onSearch?: (query: string) => void;
  /** Width of the open field in px (it never exceeds its container). */
  width?: number;
  /** How much the glass overshoots as it opens, 0 (none) to 100. */
  bounce?: number;
  /** Lensing strength of the rim in px (Chromium only). */
  refraction?: number;
  /** Most suggestions shown at once. */
  maxResults?: number;
  defaultOpen?: boolean;
  className?: string;
};

const DEFAULT_SUGGESTIONS = ["Coffee near me", "Weekend in Lisbon", "Running shoes", "Sourdough starter", "Jazz playlists"];
const SIZE = 48;

export function GlassSearch({
  placeholder = "Search",
  suggestions = DEFAULT_SUGGESTIONS,
  onSearch,
  width = 280,
  bounce = 35,
  refraction = 30,
  maxResults = 4,
  defaultOpen = false,
  className,
}: GlassSearchProps) {
  const reduce = useReducedMotion();
  const listId = useId();
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(open);

  const results = (query ? suggestions.filter((s) => s.toLowerCase().includes(query.trim().toLowerCase())) : suggestions).slice(0, maxResults);
  const spring = reduce ? { type: "spring" as const, stiffness: 600, damping: 60 } : { type: "spring" as const, stiffness: 380, damping: Math.max(14, 32 - bounce * 0.18) };

  // Focus follows the morph: into the field on open, back to the button on close.
  useEffect(() => {
    if (open && !wasOpen.current) input.current?.focus();
    if (!open && wasOpen.current) trigger.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const close = () => {
    setOpen(false);
    setQuery("");
    setActive(-1);
  };
  const pick = (text: string) => {
    setQuery(text);
    setActive(-1);
    onSearch?.(text);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setActive((a) => (a + 1) % results.length);
    } else if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setActive((a) => (a <= 0 ? results.length - 1 : a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (active >= 0 && results[active]) pick(results[active]);
      else if (query.trim()) onSearch?.(query.trim());
    }
  };

  return (
    <div className={cn("relative flex max-w-full flex-col items-start gap-2", className)}>
      <div className="flex max-w-full items-center">
        <motion.div
          className="relative shrink overflow-hidden rounded-full text-foreground shadow-raised"
          initial={false}
          animate={{ width: open ? width : SIZE }}
          transition={spring}
          style={{ height: SIZE, maxWidth: open ? `calc(100% - ${SIZE + 8}px)` : undefined }}
        >
          <LiquidGlass radius={999} blur={14} refraction={refraction} />
          {open ? (
            <div className="relative flex h-full items-center gap-2 ps-3.5 pe-3">
              <Search className="size-[1.1rem] shrink-0 text-muted-foreground" aria-hidden />
              <input
                ref={input}
                role="combobox"
                aria-label={placeholder}
                aria-expanded={results.length > 0}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                value={query}
                placeholder={placeholder}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(-1);
                }}
                onKeyDown={onKeyDown}
                className="h-full min-w-0 flex-1 bg-transparent text-[0.95rem] outline-none placeholder:text-foreground/55"
              />
              <Mic className="size-[1.1rem] shrink-0 text-muted-foreground" aria-hidden />
            </div>
          ) : (
            <motion.button
              ref={trigger}
              type="button"
              aria-label={placeholder}
              aria-expanded={false}
              onClick={() => setOpen(true)}
              whileTap={{ scale: 0.9 }}
              transition={spring}
              className="relative flex size-full items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
            >
              <Search className="size-5" />
            </motion.button>
          )}
        </motion.div>
        <AnimatePresence initial={false}>
          {open && (
            // The close button starts as a tiny drop at the field's end and splits away from it.
            // (Scale, not opacity: a fading parent would cut the glass off from its backdrop.)
            <motion.button
              key="close"
              type="button"
              aria-label="Close search"
              onClick={close}
              initial={{ marginInlineStart: -SIZE / 2, scale: 0 }}
              animate={{ marginInlineStart: 8, scale: 1 }}
              exit={{ marginInlineStart: -SIZE / 2, scale: 0 }}
              whileTap={{ scale: 0.9 }}
              transition={{ ...spring, delay: reduce ? 0 : 0.05 }}
              className="relative flex shrink-0 items-center justify-center rounded-full text-foreground shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              style={{ width: SIZE, height: SIZE }}
            >
              <LiquidGlass radius={999} blur={14} refraction={refraction} />
              <X className="relative size-5" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {open && results.length > 0 && (
          <motion.ul
            key="list"
            id={listId}
            role="listbox"
            aria-label="Suggestions"
            initial={{ y: -10, scale: 0.6 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: -10, scale: 0, transition: { type: "spring", stiffness: 600, damping: 50 } }}
            transition={spring}
            className="relative w-full max-w-full origin-top rounded-3xl p-1.5 text-foreground shadow-raised"
            style={{ width }}
          >
            <LiquidGlass radius={24} blur={18} refraction={0} tint="color-mix(in oklch, var(--card) 55%, transparent)" />
            {results.map((s, i) => (
              <motion.li
                key={s}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...spring, delay: reduce ? 0 : 0.03 * i }}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => pick(s)}
                onPointerEnter={() => setActive(i)}
                className={cn("relative flex h-10 cursor-pointer items-center gap-2.5 rounded-2xl px-3 text-sm", i === active && "bg-foreground/10")}
              >
                <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="truncate">{s}</span>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
