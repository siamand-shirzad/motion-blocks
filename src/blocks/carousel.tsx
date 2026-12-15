// Carousel: centred slides you swipe through. Drag or flick the track and it
// settles on the nearest slide, carrying your speed into the spring; slides
// shrink and fade a little as they move off centre. Pressing a side slide
// brings it to the middle. Keyboard: the carousel is a focusable region where
// ← / → step slides, Home / End jump to the ends; the dots and the previous /
// next buttons work too, and the current slide is announced. In RTL the first
// slide sits at the right and swiping mirrors.

import { useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";

import { cn } from "@/lib/cn";

export type CarouselSlide = { id: string; title: string; subtitle?: string; price?: string; tone?: 1 | 2 | 3 | 4 | 5 };

export type CarouselProps = {
  slides?: CarouselSlide[];
  onChange?: (index: number) => void;
  /** Space between slides, in px. */
  gap?: number;
  /** Size of the slides beside the centre one, as a percent. */
  sideScale?: number;
  /** How lively the track settles, 0 to 100. */
  bounce?: number;
  /** Slide width in px. */
  slideWidth?: number;
  label?: string;
  className?: string;
};

const DEFAULT_SLIDES: CarouselSlide[] = [
  { id: "kyoto", title: "Kyoto", subtitle: "Japan · 9 nights", price: "From $1,240", tone: 4 },
  { id: "lisbon", title: "Lisbon", subtitle: "Portugal · 5 nights", price: "From $640", tone: 3 },
  { id: "reykjavik", title: "Reykjavík", subtitle: "Iceland · 6 nights", price: "From $980", tone: 2 },
  { id: "cape-town", title: "Cape Town", subtitle: "South Africa · 8 nights", price: "From $1,100", tone: 5 },
  { id: "oaxaca", title: "Oaxaca", subtitle: "Mexico · 7 nights", price: "From $720", tone: 1 },
];

function Slide({
  slide,
  i,
  n,
  x,
  pos,
  sideScale,
  current,
  width,
  onPick,
}: {
  slide: CarouselSlide;
  i: number;
  n: number;
  x: MotionValue<number>;
  pos: (x: number) => number;
  sideScale: number;
  current: boolean;
  width: number;
  onPick: () => void;
}) {
  const distance = useTransform(x, (v) => Math.min(1, Math.abs(pos(v) - i)));
  const scale = useTransform(distance, (d) => 1 - d * (1 - sideScale / 100));
  const opacity = useTransform(distance, (d) => 1 - d * 0.35);
  const tone = `var(--chart-${slide.tone ?? 1})`;
  return (
    <motion.div
      role="group"
      aria-roledescription="slide"
      aria-label={`${i + 1} of ${n}: ${slide.title}`}
      aria-hidden={!current || undefined}
      onClick={onPick}
      style={{ scale, opacity, width }}
      className="relative h-36 shrink-0 overflow-hidden rounded-2xl shadow-raised"
    >
      <span
        className="absolute inset-0"
        style={{
          background: `radial-gradient(120% 80% at 80% 10%, color-mix(in oklch, ${tone} 55%, var(--card)), transparent 60%), linear-gradient(160deg, ${tone}, color-mix(in oklch, ${tone} 55%, var(--foreground)))`,
        }}
      />
      <span className="absolute inset-x-0 bottom-0 flex flex-col p-3.5" style={{ color: "var(--card)" }}>
        <span className="flex items-center gap-1 text-[11px] opacity-85">
          <MapPin className="size-3" aria-hidden /> {slide.subtitle}
        </span>
        <span className="text-lg font-semibold leading-tight">{slide.title}</span>
        {slide.price && <span className="text-xs font-medium opacity-90">{slide.price}</span>}
      </span>
    </motion.div>
  );
}

export function Carousel({ slides = DEFAULT_SLIDES, onChange, gap = 12, sideScale = 88, bounce = 30, slideWidth = 208, label = "Trips", className }: CarouselProps) {
  const n = slides.length;
  const [index, setIndex] = useState(0);
  const [viewport, setViewport] = useState(320);
  const [sign, setSign] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const x = useMotionValue(0);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    setSign(getComputedStyle(el).direction === "rtl" ? -1 : 1);
    const ro = new ResizeObserver(([entry]) => setViewport(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stride = slideWidth + gap;
  const offset = (viewport - slideWidth) / 2;
  const xFor = (i: number) => sign * (offset - i * stride);
  /** Fractional slide position for a track offset. */
  const pos = (v: number) => (offset - v * sign) / stride;
  const spring = { type: "spring" as const, stiffness: 300, damping: Math.max(14, 40 - bounce * 0.26) };

  const go = (i: number, velocity = 0) => {
    const next = Math.max(0, Math.min(n - 1, i));
    setIndex(next);
    if (next !== index) onChange?.(next);
    animate(x, xFor(next), { ...spring, velocity });
  };
  // Re-centre when the size, direction or spacing changes.
  // (xFor depends only on the values listed.)
  useLayoutEffect(() => {
    x.jump(xFor(index));
  }, [viewport, sign, stride]);

  const limits = sign === 1 ? { left: xFor(n - 1), right: xFor(0) } : { left: xFor(0), right: xFor(n - 1) };
  const btn = "flex size-10 items-center justify-center rounded-full border bg-card shadow-card hover:bg-muted active:scale-95 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div className={cn("flex w-80 flex-col items-center gap-3", className)}>
      <div
        ref={root}
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={0}
        onKeyDown={(e) => {
          const step = e.key === "ArrowRight" ? sign : e.key === "ArrowLeft" ? -sign : 0;
          if (step) {
            e.preventDefault();
            go(index + step);
          } else if (e.key === "Home") go(0);
          else if (e.key === "End") go(n - 1);
        }}
        className="relative w-full overflow-hidden rounded-2xl py-1 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <motion.div
          drag="x"
          dragConstraints={limits}
          dragElastic={0.18}
          dragMomentum={false}
          onDragStart={() => (dragged.current = true)}
          onDragEnd={(_, info) => {
            const projected = x.get() + info.velocity.x * 0.18;
            go(Math.round(pos(projected)), info.velocity.x);
            window.setTimeout(() => (dragged.current = false), 0);
          }}
          style={{ x, gap }}
          className="flex w-max cursor-grab touch-pan-y select-none active:cursor-grabbing"
        >
          {slides.map((slide, i) => (
            <Slide
              key={slide.id}
              slide={slide}
              i={i}
              n={n}
              x={x}
              pos={pos}
              sideScale={sideScale}
              current={i === index}
              width={slideWidth}
              onPick={() => !dragged.current && i !== index && go(i)}
            />
          ))}
        </motion.div>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" className={btn} aria-label="Previous slide" disabled={index === 0} onClick={() => go(index - 1)}>
          <ChevronLeft className="size-4 rtl:-scale-x-100" />
        </button>
        <div className="flex items-center">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Go to ${s.title}`}
              aria-current={i === index || undefined}
              onClick={() => go(i)}
              className="flex size-10 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <motion.span
                className="block h-1.5 rounded-full"
                animate={{ width: i === index ? 16 : 6, backgroundColor: i === index ? "var(--foreground)" : "var(--border)" }}
                transition={{ type: "spring", stiffness: 500, damping: 34 }}
              />
            </button>
          ))}
        </div>
        <button type="button" className={btn} aria-label="Next slide" disabled={index === n - 1} onClick={() => go(index + 1)}>
          <ChevronRight className="size-4 rtl:-scale-x-100" />
        </button>
      </div>
      <p className="sr-only" aria-live="polite">{`Slide ${index + 1} of ${n}: ${slides[index]?.title}`}</p>
    </div>
  );
}
