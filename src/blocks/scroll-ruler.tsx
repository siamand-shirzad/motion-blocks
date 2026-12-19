// Scroll ruler: a tactile horizontal tape-measure picker for precise numeric input.
// Scroll, drag, spin the mouse wheel or use arrow keys to slide ticks beneath the
// fixed center needle. Ticks fade toward both edges, snap magnetically to each step,
// and play a gentle pitch-mapped tick sound as you cross values. Quick-step buttons
// let touch and keyboard users nudge or jump without dragging.
// Accessibility: exposes role="slider" with aria-valuemin, aria-valuemax,
// aria-valuenow and aria-valuetext; supports Arrow keys (Shift for 5×), Home and End.
// The numeric scale stays dir="ltr" while surrounding chrome follows document direction.

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Minus, Plus, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type ScrollRulerProps = {
  /** Accessible label shown above the readout. */
  label?: string;
  min?: number;
  max?: number;
  step?: number;
  /** How many steps between tall labeled major ticks. */
  majorEvery?: number;
  /** Short suffix displayed beside the readout (e.g. "px", "kg", "°"). */
  unit?: string;
  defaultValue?: number;
  /** Controlled value. */
  value?: number;
  onChange?: (value: number) => void;
  /** Pixels between adjacent step ticks. */
  tickSpacing?: number;
  /** Corner radius of the outer surface in pixels. */
  corner?: number;
  /** Show quick-jump preset buttons beneath the ruler. */
  presets?: number[];
  /** Play a pitched Web Audio tick when stepping. */
  sound?: boolean;
  className?: string;
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function decimalsOf(step: number) {
  const s = String(step);
  const idx = s.indexOf(".");
  return idx < 0 ? 0 : s.length - idx - 1;
}

function roundToStep(raw: number, min: number, max: number, step: number) {
  const safeStep = step > 0 ? step : 1;
  const snapped = Math.round((raw - min) / safeStep) * safeStep + min;
  const dec = decimalsOf(safeStep);
  const rounded = Number(snapped.toFixed(dec));
  return clamp(rounded, min, max);
}

export function ScrollRuler({
  label = "Aperture",
  min = 0,
  max = 100,
  step = 1,
  majorEvery = 10,
  unit = "%",
  defaultValue = 40,
  value: controlled,
  onChange,
  tickSpacing = 12,
  corner = 20,
  presets = [15, 40, 75, 100],
  sound = true,
  className,
}: ScrollRulerProps) {
  const reduced = useReducedMotion();
  const labelId = useId();
  const safeStep = step > 0 ? step : 1;
  const safeMax = max > min ? max : min + safeStep;
  const safeMajor = Math.max(1, Math.round(majorEvery));
  const totalSteps = Math.round((safeMax - min) / safeStep);
  const dec = decimalsOf(safeStep);

  const [internal, setInternal] = useState(() => roundToStep(defaultValue, min, safeMax, safeStep));
  const current = controlled !== undefined ? roundToStep(controlled, min, safeMax, safeStep) : internal;

  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: number; startX: number; startScroll: number; moved: boolean } | null>(null);
  const scrollSyncRef = useRef(false);
  const lastValRef = useRef(current);
  const snapTimerRef = useRef(0);
  const [dragging, setDragging] = useState(false);

  const commit = useCallback(
    (next: number, playTick = true) => {
      const clamped = roundToStep(next, min, safeMax, safeStep);
      if (clamped === lastValRef.current) return;
      lastValRef.current = clamped;
      if (controlled === undefined) setInternal(clamped);
      onChange?.(clamped);
      if (playTick && sound) {
        const ratio = (clamped - min) / Math.max(safeStep, safeMax - min);
        playSound("tick", ratio);
      }
    },
    [controlled, min, onChange, safeMax, safeStep, sound],
  );

  const scrollToValue = useCallback(
    (val: number, instant = false) => {
      const el = scrollerRef.current;
      if (!el) return;
      const idx = (val - min) / safeStep;
      const targetLeft = idx * tickSpacing;
      scrollSyncRef.current = true;
      el.scrollTo({ left: targetLeft, behavior: instant || reduced ? "auto" : "smooth" });
      window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = window.setTimeout(() => {
        scrollSyncRef.current = false;
      }, instant || reduced ? 60 : 280);
    },
    [min, reduced, safeStep, tickSpacing],
  );

  useEffect(() => {
    lastValRef.current = current;
    if (!dragging && !scrollSyncRef.current) {
      scrollToValue(current, true);
    }
  }, [current, dragging, scrollToValue]);

  useEffect(() => () => window.clearTimeout(snapTimerRef.current), []);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    if (scrollSyncRef.current) return;
    const rawIdx = el.scrollLeft / tickSpacing;
    const next = roundToStep(min + rawIdx * safeStep, min, safeMax, safeStep);
    if (next !== lastValRef.current) {
      commit(next, true);
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    scrollSyncRef.current = false;
    dragRef.current = { id: e.pointerId, startX: e.clientX, startScroll: el.scrollLeft, moved: false };
    setDragging(true);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = scrollerRef.current;
    if (!d || !el || e.pointerId !== d.id) return;
    const dx = e.clientX - d.startX;
    if (Math.abs(dx) > 2) d.moved = true;
    el.scrollLeft = d.startScroll - dx;
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = scrollerRef.current;
    if (!d || e.pointerId !== d.id) return;
    dragRef.current = null;
    setDragging(false);
    if (el && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    scrollToValue(lastValRef.current, false);
  };

  const nudge = (deltaSteps: number) => {
    const next = roundToStep(current + deltaSteps * safeStep, min, safeMax, safeStep);
    commit(next, true);
    scrollToValue(next, false);
  };

  const jump = (target: number) => {
    const next = roundToStep(target, min, safeMax, safeStep);
    if (next !== current) {
      commit(next, false);
      if (sound) playSound("select");
    }
    scrollToValue(next, false);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const mult = e.shiftKey ? 5 : 1;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      nudge(mult);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      nudge(-mult);
    } else if (e.key === "PageUp") {
      e.preventDefault();
      nudge(safeMajor);
    } else if (e.key === "PageDown") {
      e.preventDefault();
      nudge(-safeMajor);
    } else if (e.key === "Home") {
      e.preventDefault();
      jump(min);
    } else if (e.key === "End") {
      e.preventDefault();
      jump(safeMax);
    }
  };

  const ticks = useMemo(() => {
    const count = Math.min(totalSteps, 400);
    return Array.from({ length: count + 1 }, (_, i) => {
      const value = Number((min + i * safeStep).toFixed(dec));
      const isMajor = i % safeMajor === 0;
      const isMid = !isMajor && safeMajor % 2 === 0 && i % (safeMajor / 2) === 0;
      return { i, value, isMajor, isMid };
    });
  }, [dec, min, safeMajor, safeStep, totalSteps]);

  const validPresets = presets.filter((p) => p >= min && p <= safeMax);
  const formatted = current.toFixed(dec);
  const resetTarget = roundToStep(defaultValue, min, safeMax, safeStep);

  return (
    <div
      style={{ borderRadius: corner }}
      className={cn("w-full max-w-sm border bg-card p-4 shadow-card select-none", className)}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p id={labelId} className="text-xs font-medium text-muted-foreground">
            {label}
          </p>
          <div className="mt-0.5 flex items-baseline gap-1" dir="ltr">
            <motion.span
              key={formatted}
              initial={reduced ? false : { y: 4, opacity: 0.65 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 520, damping: 32 }}
              className="text-2xl font-semibold tracking-tight text-foreground tabular-nums"
            >
              {formatted}
            </motion.span>
            {unit && <span className="text-sm font-medium text-muted-foreground">{unit}</span>}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Decrease ${label}`}
            disabled={current <= min}
            onClick={() => nudge(-1)}
            className="flex size-10 items-center justify-center rounded-xl border bg-background text-foreground transition-colors hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Minus className="size-4" />
          </button>
          <button
            type="button"
            aria-label={`Increase ${label}`}
            disabled={current >= safeMax}
            onClick={() => nudge(1)}
            className="flex size-10 items-center justify-center rounded-xl border bg-background text-foreground transition-colors hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Plus className="size-4" />
          </button>
          <button
            type="button"
            aria-label={`Reset ${label} to ${resetTarget}${unit}`}
            disabled={current === resetTarget}
            onClick={() => jump(resetTarget)}
            className="flex size-10 items-center justify-center rounded-xl border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-35 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Tactile scale viewport — kept LTR so values always run left to right */}
      <div
        dir="ltr"
        role="slider"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-valuemin={min}
        aria-valuemax={safeMax}
        aria-valuenow={current}
        aria-valuetext={`${formatted}${unit}`}
        onKeyDown={onKeyDown}
        className="relative overflow-hidden rounded-xl border bg-muted/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {/* Center indicator needle */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 start-1/2 z-10 flex -translate-x-1/2 flex-col items-center"
        >
          <span className="h-2 w-2 -translate-y-0.5 rotate-45 rounded-[2px] bg-primary shadow-card" />
          <span className={cn("w-0.5 flex-1 rounded-full bg-primary transition-transform duration-150", dragging && "scale-x-125")} />
        </div>

        <div
          ref={scrollerRef}
          onScroll={handleScroll}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={cn(
            "relative flex h-[4.5rem] items-end overflow-x-auto overflow-y-hidden scroll-smooth snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            dragging ? "cursor-grabbing scroll-auto snap-none" : "cursor-grab",
          )}
          style={{
            WebkitMaskImage: "linear-gradient(to right, transparent, black 18%, black 82%, transparent)",
            maskImage: "linear-gradient(to right, transparent, black 18%, black 82%, transparent)",
            paddingInline: "calc(50% - 1px)",
          }}
        >
          <div className="relative flex h-full items-end" style={{ width: ticks.length > 0 ? (ticks.length - 1) * tickSpacing : 0 }}>
            {ticks.map((t) => {
              const active = Math.abs(t.value - current) < safeStep * 0.4;
              return (
                <div
                  key={t.i}
                  style={{ left: t.i * tickSpacing }}
                  className="pointer-events-none absolute bottom-0 flex -translate-x-1/2 snap-center flex-col items-center"
                >
                  {t.isMajor && (
                    <span
                      className={cn(
                        "mb-1.5 text-[10px] font-medium tabular-nums transition-colors",
                        active ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {t.value}
                    </span>
                  )}
                  <span
                    className={cn(
                      "rounded-full transition-colors",
                      t.isMajor ? "h-6 w-[2px] bg-foreground/70" : t.isMid ? "h-4 w-[1.5px] bg-foreground/40" : "h-2.5 w-px bg-muted-foreground/45",
                      active && "bg-primary",
                    )}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {validPresets.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Preset values">
          {validPresets.map((p) => {
            const selected = Math.abs(current - p) < safeStep * 0.4;
            return (
              <button
                key={p}
                type="button"
                aria-pressed={selected}
                onClick={() => jump(p)}
                dir="ltr"
                className={cn(
                  "min-h-8 flex-1 rounded-lg border px-2 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {p}
                {unit}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
