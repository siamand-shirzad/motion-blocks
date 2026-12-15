// Page stack: iOS push/pop navigation. Tapping a row pushes the next page in
// from the trailing edge while the page underneath slides a third of the way
// back (parallax) and dims. Swipe right to go back: the page tracks your
// finger, the one underneath slides out from behind it, and on release it
// projects your flick (velocity × 0.2 s) to decide whether to pop or snap
// back, carrying the velocity into the spring. Swipes and transitions are
// interruptible, so you can catch a page that's mid-push. By default, as in
// iOS 26, the back swipe works from anywhere on the page; set edgeOnly for
// the classic 24 px edge. Mirrors in RTL. Each page has a real Liquid Glass
// back button; pages underneath are inert, and focus moves to the new page's
// heading on push and to the revealed page on pop.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type AnimationPlaybackControls, type MotionValue } from "motion/react";
import { ChevronLeft, ChevronRight, Info, Moon, Settings, SunMedium, Volume2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type PageStackProps = {
  /** How far the page underneath slides back, 0 (none) to 0.5 of the width. */
  parallax?: number;
  /** Spring stiffness for push and pop, 200–700. */
  stiffness?: number;
  /** Only start a back swipe from the leading 24 px (classic iOS). */
  edgeOnly?: boolean;
  /** How dark the page underneath gets, 0 to 0.4. */
  dim?: number;
  className?: string;
};

type RowDef = { label: string; value?: string; to?: string; icon?: typeof Settings; tone?: string };
type PageDef = { title: string; rows: RowDef[]; footer?: string };

const PAGES: Record<string, PageDef> = {
  root: {
    title: "Settings",
    rows: [
      { label: "General", to: "general", icon: Settings, tone: "bg-muted-foreground" },
      { label: "Display & Brightness", to: "display", icon: SunMedium, tone: "bg-primary" },
      { label: "Sounds & Haptics", to: "sounds", icon: Volume2, tone: "bg-destructive" },
      { label: "Focus", to: "focus", icon: Moon, tone: "bg-chart-1" },
    ],
  },
  general: {
    title: "General",
    rows: [{ label: "About", to: "about", icon: Info, tone: "bg-muted-foreground" }, { label: "Software Update", value: "26.2" }, { label: "iPhone Storage", value: "141 GB free" }, { label: "Date & Time" }],
  },
  about: {
    title: "About",
    rows: [{ label: "Name", value: "Alex's iPhone" }, { label: "iOS Version", value: "26.2" }, { label: "Model Name", value: "iPhone 17 Pro" }, { label: "Capacity", value: "256 GB" }, { label: "Songs", value: "1,284" }],
  },
  display: { title: "Display & Brightness", rows: [{ label: "Appearance", value: "Automatic" }, { label: "Text Size" }, { label: "Night Shift", value: "22:00" }, { label: "Auto-Lock", value: "1 minute" }] },
  sounds: { title: "Sounds & Haptics", rows: [{ label: "Ringtone", value: "Reflection" }, { label: "Text Tone", value: "Note" }, { label: "Keyboard Feedback" }, { label: "System Haptics", value: "On" }] },
  focus: { title: "Focus", rows: [{ label: "Do Not Disturb", value: "Off" }, { label: "Sleep", value: "22:30" }, { label: "Work", value: "Weekdays" }], footer: "Focus lets you silence notifications and calls." },
};

const PROJECT_S = 0.2;
const EDGE_PX = 24;

function Page({
  id,
  depth,
  role,
  progress,
  width,
  sign,
  parallax,
  dim,
  onPush,
  onBack,
}: {
  id: string;
  depth: number;
  role: "top" | "under" | "hidden";
  progress: MotionValue<number>;
  width: number;
  sign: number;
  parallax: number;
  dim: number;
  onPush: (to: string) => void;
  onBack: () => void;
}) {
  const page = PAGES[id];
  const heading = useRef<HTMLHeadingElement>(null);
  // Top page: 0 → shown, 1 → off at the trailing edge. Under page: slides back as the top covers it.
  const x = useTransform(progress, (p) => (role === "top" ? p * width * sign : role === "under" ? -(1 - p) * width * parallax * sign : 0));
  const shade = useTransform(progress, (p) => (role === "under" ? (1 - p) * dim : 0));

  const mounted = useRef(false);
  useEffect(() => {
    // Focus follows navigation (a push, or a pop revealing this page), but not the first render of the root.
    const first = !mounted.current;
    mounted.current = true;
    if (role === "top" && !(first && depth === 0)) requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }, [role, depth]);

  return (
    <motion.section
      aria-hidden={role !== "top"}
      inert={role !== "top"}
      style={{ x, zIndex: depth, display: role === "hidden" ? "none" : undefined }}
      className={cn("absolute inset-0 flex flex-col bg-background", role === "top" && depth > 0 && "shadow-[0_0_24px_color-mix(in_oklab,var(--foreground)_18%,transparent)]")}
    >
      <div className="relative flex h-12 shrink-0 items-center justify-center px-2">
        {depth > 0 && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute start-2 flex size-10 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--card)_60%,transparent)] shadow-[inset_0_1px_0_color-mix(in_oklab,var(--card)_90%,transparent),inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_8%,transparent)] shadow-card backdrop-blur-xl backdrop-saturate-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <ChevronLeft className="size-5 rtl:-scale-x-100" />
          </button>
        )}
        <h2 ref={heading} tabIndex={-1} className={cn("truncate px-12 font-semibold outline-none", depth === 0 ? "w-full px-2 text-start text-2xl font-bold" : "text-sm")}>
          {page.title}
        </h2>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden px-3 pb-3">
        <ul className="overflow-hidden rounded-2xl bg-card shadow-card">
          {page.rows.map((r) => {
            const Icon = r.icon;
            const inner = (
              <>
                {Icon && (
                  <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg text-background", r.tone)}>
                    <Icon className="size-4" />
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate text-start text-sm">{r.label}</span>
                {r.value && <span className="shrink-0 text-sm text-muted-foreground">{r.value}</span>}
                {r.to && <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:-scale-x-100" />}
              </>
            );
            return (
              <li key={r.label} className="border-b border-[color-mix(in_oklab,var(--border)_80%,transparent)] last:border-b-0">
                {r.to ? (
                  <button
                    type="button"
                    data-push
                    onClick={() => onPush(r.to as string)}
                    className="flex min-h-11 w-full items-center gap-3 px-3 transition-colors active:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  >
                    {inner}
                  </button>
                ) : (
                  <div className="flex min-h-11 items-center gap-3 px-3">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
        {page.footer && <p className="px-3 pt-2 text-[11px] text-muted-foreground">{page.footer}</p>}
      </div>
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-foreground" style={{ opacity: shade }} />
    </motion.section>
  );
}

export function PageStack({ parallax = 0.3, stiffness = 420, edgeOnly = false, dim = 0.12, className }: PageStackProps) {
  const [stack, setStack] = useState<string[]>(["root"]);
  const [width, setWidth] = useState(304);
  const [sign, setSign] = useState(1);
  const stage = useRef<HTMLDivElement>(null);
  const progress = useMotionValue(0);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const popping = useRef(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    setSign(getComputedStyle(el).direction === "rtl" ? -1 : 1);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => {
      ro.disconnect();
      anim.current?.stop();
    };
  }, []);

  const spring = (velocity = 0) => (reduce ? { type: "spring" as const, stiffness: 500, damping: 55 } : { type: "spring" as const, stiffness, damping: 42, velocity });

  const finishPop = () => {
    popping.current = false;
    progress.jump(0);
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  };

  const push = (to: string) => {
    if (popping.current) finishPop();
    anim.current?.stop();
    setStack((s) => [...s, to]);
    progress.jump(1);
    anim.current = animate(progress, 0, spring());
  };
  const pop = (velocity = 0) => {
    if (stack.length < 2) return;
    anim.current?.stop();
    popping.current = true;
    anim.current = animate(progress, 1, { ...spring(velocity), restDelta: 0.001 });
    anim.current.finished.then(() => {
      if (popping.current) finishPop();
    });
  };

  const drag = useRef<{ id: number; sx: number; sy: number; from: number; axis: "x" | "y" | null } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (stack.length < 2 || (e.pointerType === "mouse" && e.button !== 0)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const fromEdge = sign === 1 ? e.clientX - rect.left : rect.right - e.clientX;
    if (edgeOnly && fromEdge > EDGE_PX) return;
    drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, from: progress.get(), axis: null };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = (e.clientX - d.sx) * sign;
    const dy = e.clientY - d.sy;
    if (!d.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      d.axis = dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
      if (d.axis !== "x") return;
      anim.current?.stop(); // catch a page mid-push or mid-pop
      popping.current = false;
      d.from = progress.get();
      d.sx = e.clientX;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (d.axis !== "x") return;
    const p = d.from + ((e.clientX - d.sx) * sign) / width;
    // Dragging the page past its resting place resists, then stops.
    progress.set(p < 0 ? -Math.min(0.04, -p * 0.15) : Math.min(1, p));
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId || d.axis !== "x") return;
    const v = progress.getVelocity(); // progress per second
    const projected = progress.get() + v * PROJECT_S;
    if (projected > 0.5) pop(v);
    else {
      anim.current?.stop();
      anim.current = animate(progress, 0, spring(v));
    }
  };

  return (
    <div
      ref={stage}
      className={cn("relative isolate h-72 w-[19rem] touch-pan-y select-none overflow-hidden rounded-[2rem] border bg-background shadow-raised", className)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={(e) => {
        // A swipe that ends over a row should not also push it.
        if ((e.target as HTMLElement).closest("[data-push]") && Math.abs(progress.getVelocity()) > 0.5) e.stopPropagation();
      }}
    >
      {stack.map((id, i) => (
        <Page
          key={`${id}-${i}`}
          id={id}
          depth={i}
          role={i === stack.length - 1 ? "top" : i === stack.length - 2 ? "under" : "hidden"}
          progress={progress}
          width={width}
          sign={sign}
          parallax={parallax}
          dim={dim}
          onPush={push}
          onBack={() => pop()}
        />
      ))}
    </div>
  );
}
