// Onboarding stepper: swipeable intro slides with pagination dots that morph
// live with your finger. Drag the slides and the dots stretch and shrink in
// step with the drag; let go and a flick or a past-the-quarter drag snaps to
// the next slide on a spring. Artwork drifts at its own pace for a little
// parallax, and the Next button morphs into "Get started" on the last slide.
// The slides are a carousel region (arrow keys work when it is focused);
// hidden slides are aria-hidden; dots are real buttons. Dragging, the arrow
// keys and the slide order all mirror in RTL.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue, type PanInfo } from "motion/react";
import { ArrowRight, Bell, Rocket, Sparkles, Users, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type OnboardingSlide = { title: string; body: string; icon?: LucideIcon; art?: ReactNode };

export type StepperOnboardingProps = {
  slides?: OnboardingSlide[];
  /** How lively a slide settles, 0 (none) to 100. */
  bounce?: number;
  /** How far the artwork lags behind the slide, 0 (none) to 100. */
  parallax?: number;
  /** Width of the active pagination pill in px. */
  pillWidth?: number;
  onFinish?: () => void;
  className?: string;
};

const DEFAULT_SLIDES: OnboardingSlide[] = [
  { title: "Welcome to Relay", body: "One inbox for every message your team receives.", icon: Sparkles },
  { title: "Bring your team", body: "Assign threads, leave notes, never double-reply.", icon: Users },
  { title: "Stay in the loop", body: "Smart alerts only when something needs you.", icon: Bell },
  { title: "You're ready", body: "Connect your first channel and take off.", icon: Rocket },
];

const DOT = 8;
const CHARTS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-4)", "var(--chart-3)", "var(--chart-5)"];

/** Default artwork: a gradient tile with orbiting shapes and the slide's icon. */
function Art({ i, icon: Icon }: { i: number; icon?: LucideIcon }) {
  const a = CHARTS[i % CHARTS.length];
  const b = CHARTS[(i + 1) % CHARTS.length];
  return (
    <div className="relative mx-auto flex size-24 items-center justify-center">
      <span className="absolute inset-0 rounded-[28px] opacity-90" style={{ background: `linear-gradient(140deg, ${a}, ${b})` }} />
      <span className="absolute -end-3 top-1 size-6 rounded-full opacity-60" style={{ background: b }} />
      <span className="absolute -start-2 bottom-2 size-4 rounded-md opacity-50" style={{ background: a, rotate: "18deg" }} />
      {Icon && <Icon className="relative size-9 text-primary-foreground" strokeWidth={1.75} aria-hidden />}
    </div>
  );
}

function Dot({ i, progress, pillWidth, onPress, count, active }: { i: number; progress: MotionValue<number>; pillWidth: number; onPress: () => void; count: number; active: boolean }) {
  // 1 when this dot is the current page, falling to 0 a page away.
  const near = useTransform(progress, (p) => Math.max(0, 1 - Math.abs(p - i)));
  const width = useTransform(near, (t) => DOT + (pillWidth - DOT) * t);
  const opacity = useTransform(near, (t) => 0.28 + 0.72 * t);
  return (
    <button
      type="button"
      aria-label={`Slide ${i + 1} of ${count}`}
      aria-current={active ? "step" : undefined}
      onClick={onPress}
      className="flex h-10 items-center rounded-full px-1 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <motion.span className="block rounded-full bg-primary" style={{ width, opacity, height: DOT }} />
    </button>
  );
}

function Slide({ i, x, width, sign, parallax, slide, hidden }: { i: number; x: MotionValue<number>; width: number; sign: number; parallax: number; slide: OnboardingSlide; hidden: boolean }) {
  // How far this slide sits from centre, in px, as the track moves.
  const shift = useTransform(x, (v) => -(v + i * width * sign) * (parallax / 100) * 0.6);
  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-hidden={hidden}
      className="absolute inset-y-0 flex flex-col items-center justify-center gap-4 px-6 text-center"
      style={{ left: i * width * sign, width }}
    >
      <motion.div style={{ x: shift }}>{slide.art ?? <Art i={i} icon={slide.icon} />}</motion.div>
      <div>
        <p className="text-base font-semibold">{slide.title}</p>
        <p className="mt-1 text-sm text-balance text-muted-foreground">{slide.body}</p>
      </div>
    </div>
  );
}

export function StepperOnboarding({ slides = DEFAULT_SLIDES, bounce = 25, parallax = 50, pillWidth = 24, onFinish, className }: StepperOnboardingProps) {
  const [index, setIndex] = useState(0);
  const reduced = useReducedMotion();
  const viewport = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(288);
  const [rtl, setRtl] = useState(false);
  const sign = rtl ? -1 : 1;
  const x = useMotionValue(0);
  const progress = useTransform(x, (v) => (width ? (-v * sign) / width : 0));

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    setRtl(getComputedStyle(el).direction === "rtl");
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const spring = { type: "spring" as const, stiffness: 300, damping: 34 - bounce * 0.22 };
  const target = -index * width * sign;
  const settled = useRef(false);
  useEffect(() => {
    // Jump on first layout and on resize; animate on page changes.
    if (!settled.current || reduced) {
      settled.current = true;
      x.set(target);
      return;
    }
    const a = animate(x, target, spring);
    return () => a.stop();
    // spring is rebuilt each render; only the target matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, reduced]);

  const go = (n: number) => setIndex(Math.max(0, Math.min(slides.length - 1, n)));
  const last = index === slides.length - 1;

  const onDragEnd = (_: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    const offset = info.offset.x * sign;
    const velocity = info.velocity.x * sign;
    let next = index;
    if (offset < -width / 4 || velocity < -450) next = index + 1;
    else if (offset > width / 4 || velocity > 450) next = index - 1;
    next = Math.max(0, Math.min(slides.length - 1, next));
    if (next === index) animate(x, target, spring);
    else go(next);
  };

  const span = (slides.length - 1) * width;
  return (
    <div className={cn("relative flex w-72 flex-col overflow-hidden rounded-3xl border bg-card shadow-raised", className)}>
      <div className="absolute end-2 top-2 z-10">
        <button
          type="button"
          onClick={() => go(slides.length - 1)}
          className={cn("h-10 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-opacity hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", last && "pointer-events-none opacity-0")}
          tabIndex={last ? -1 : 0}
        >
          Skip
        </button>
      </div>
      <div
        ref={viewport}
        role="region"
        aria-roledescription="carousel"
        aria-label="Getting started"
        tabIndex={0}
        onKeyDown={(e) => {
          const fwd = rtl ? "ArrowLeft" : "ArrowRight";
          const back = rtl ? "ArrowRight" : "ArrowLeft";
          if (e.key === fwd) go(index + 1);
          else if (e.key === back) go(index - 1);
          else return;
          e.preventDefault();
        }}
        className="relative mt-4 h-52 touch-pan-y overflow-hidden focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
      >
        <motion.div
          className="absolute inset-0 cursor-grab active:cursor-grabbing"
          style={{ x }}
          drag="x"
          dragConstraints={rtl ? { left: 0, right: span } : { left: -span, right: 0 }}
          dragElastic={0.18}
          dragMomentum={false}
          onDragEnd={onDragEnd}
        >
          {slides.map((s, i) => (
            <Slide key={s.title} i={i} x={x} width={width} sign={sign} parallax={reduced ? 0 : parallax} slide={s} hidden={i !== index} />
          ))}
        </motion.div>
        <p className="sr-only" aria-live="polite">
          Slide {index + 1} of {slides.length}: {slides[index].title}
        </p>
      </div>
      <div className="flex items-center justify-between gap-2 px-4 pt-1 pb-4">
        <div className="flex items-center">
          {slides.map((s, i) => (
            <Dot key={s.title} i={i} count={slides.length} active={i === index} progress={progress} pillWidth={pillWidth} onPress={() => go(i)} />
          ))}
        </div>
        <motion.button
          layout
          type="button"
          onClick={() => (last ? onFinish?.() : go(index + 1))}
          transition={spring}
          style={{ borderRadius: 999 }}
          aria-label={last ? "Get started" : "Next slide"}
          className="flex h-10 min-w-10 items-center justify-center gap-1.5 overflow-hidden bg-primary px-3 text-sm font-medium text-primary-foreground shadow-card active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {last && (
            <motion.span layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="whitespace-nowrap ps-1">
              Get started
            </motion.span>
          )}
          <motion.span layout="position" className="flex">
            <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden />
          </motion.span>
        </motion.button>
      </div>
    </div>
  );
}
