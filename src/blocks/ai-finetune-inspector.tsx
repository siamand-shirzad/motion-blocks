// AI fine-tune inspector: a design inspector with four sliders (spacing, radius,
// opacity, type size) and a live preview card. Drag any slider yourself, or
// press "Let the agent tune": the sliders then move by themselves, one after
// another on a spring, to a new look, while the preview reshapes live. Touching
// a slider hands control back at once. Sliders are real role="slider" elements
// (arrow keys, Home/End, PageUp/PageDown). With reduced motion the agent jumps
// straight to the final values.

import { useEffect, useRef, useState } from "react";
import { animate, motion, useReducedMotion, type AnimationPlaybackControlsWithThen } from "motion/react";
import { Sparkles, Wand2 } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

type Key = "gap" | "radius" | "opacity" | "size";
type Values = Record<Key, number>;
const SPEC: { key: Key; label: string; min: number; max: number; unit: string }[] = [
  { key: "gap", label: "Spacing", min: 4, max: 28, unit: "px" },
  { key: "radius", label: "Radius", min: 0, max: 32, unit: "px" },
  { key: "opacity", label: "Opacity", min: 30, max: 100, unit: "%" },
  { key: "size", label: "Type size", min: 12, max: 24, unit: "px" },
];
const START: Values = { gap: 8, radius: 4, opacity: 100, size: 14 };
const LOOKS: Values[] = [
  { gap: 18, radius: 22, opacity: 92, size: 17 },
  { gap: 12, radius: 10, opacity: 100, size: 15 },
  { gap: 24, radius: 30, opacity: 80, size: 20 },
];

export type AiFinetuneInspectorProps = {
  /** Delay between one slider starting and the next, in ms. */
  stagger?: number;
  /** Spring stiffness of the agent's moves. */
  stiffness?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiFinetuneInspector({ stagger = 220, stiffness = 90, corner = 16, sound = true, className }: AiFinetuneInspectorProps) {
  const reduce = useReducedMotion();
  const [v, setV] = useState<Values>(START);
  const [busy, setBusy] = useState(false);
  const live = useRef(v);
  live.current = v;
  const runs = useRef<AnimationPlaybackControlsWithThen[]>([]);
  const timers = useRef<number[]>([]);
  const look = useRef(0);
  const play = (n: Parameters<typeof playSound>[0], val?: number) => sound && playSound(n, val);

  const stop = () => {
    runs.current.forEach((c) => c.stop());
    timers.current.forEach(window.clearTimeout);
    runs.current = [];
    timers.current = [];
    setBusy(false);
  };
  useEffect(() => stop, []);

  const set = (key: Key, val: number) => setV((s) => ({ ...s, [key]: val }));

  const tune = () => {
    if (busy) return;
    stop();
    const to = LOOKS[look.current++ % LOOKS.length];
    play("send");
    if (reduce) {
      setV(to);
      play("success");
      return;
    }
    setBusy(true);
    SPEC.forEach((s, i) => {
      timers.current.push(
        window.setTimeout(() => {
          const c = animate(live.current[s.key], to[s.key], {
            type: "spring",
            stiffness,
            damping: 18,
            onUpdate: (x) => set(s.key, Math.min(s.max, Math.max(s.min, x))),
            onComplete: () => {
              if (i === SPEC.length - 1) {
                setBusy(false);
                play("success");
              }
            },
          });
          runs.current.push(c);
        }, i * stagger),
      );
    });
  };

  const user = (key: Key, val: number, min: number, max: number) => {
    if (busy) stop();
    const r = Math.round(val);
    if (r !== Math.round(live.current[key])) play("tick", (r - min) / (max - min));
    set(key, r);
  };

  return (
    <div style={{ borderRadius: corner }} className={cn("grid w-full max-w-md gap-4 border bg-card p-4 shadow-card sm:grid-cols-[1fr_11rem]", className)}>
      <div className="flex flex-col gap-3.5">
        {SPEC.map((s) => (
          <Slider key={s.key} spec={s} value={v[s.key]} onChange={(x) => user(s.key, x, s.min, s.max)} />
        ))}
        <button
          type="button"
          onClick={tune}
          disabled={busy}
          className="mt-1 flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground shadow-card transition-[transform,opacity] active:scale-[0.97] disabled:opacity-70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {busy ? <Sparkles className="size-4 motion-safe:animate-pulse" /> : <Wand2 className="size-4" />}
          {busy ? "Tuning…" : "Let the agent tune"}
        </button>
      </div>
      <div className="flex items-center justify-center rounded-xl bg-muted/60 p-3" aria-label="Live preview">
        <div
          style={{ borderRadius: v.radius, opacity: v.opacity / 100, padding: v.gap, gap: v.gap, fontSize: v.size }}
          className="flex w-full flex-col border bg-card shadow-card"
        >
          <div className="font-semibold leading-tight">Weekly digest</div>
          <p className="text-[0.72em] leading-snug text-muted-foreground">Three agents finished overnight.</p>
          <span style={{ borderRadius: Math.min(v.radius, 14), padding: `${v.gap / 3}px ${v.gap / 1.5}px` }} className="self-start bg-primary text-[0.7em] font-medium text-primary-foreground">Review</span>
        </div>
      </div>
    </div>
  );
}

function Slider({ spec, value, onChange }: { spec: (typeof SPEC)[number]; value: number; onChange: (v: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(false);
  const pct = ((value - spec.min) / (spec.max - spec.min)) * 100;
  const fromPointer = (e: React.PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    const rtl = getComputedStyle(track.current!).direction === "rtl";
    let f = (e.clientX - r.left) / r.width;
    if (rtl) f = 1 - f;
    onChange(spec.min + Math.min(1, Math.max(0, f)) * (spec.max - spec.min));
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === "PageUp" || e.key === "PageDown" ? 5 : 1;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const map: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowUp: 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: -1, PageUp: 1, PageDown: -1 };
    if (e.key === "Home") onChange(spec.min);
    else if (e.key === "End") onChange(spec.max);
    else if (map[e.key]) onChange(Math.min(spec.max, Math.max(spec.min, Math.round(value) + map[e.key] * step)));
    else return;
    e.preventDefault();
  };
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{spec.label}</span>
        <span className="tabular-nums font-medium">{Math.round(value)}{spec.unit}</span>
      </div>
      <div
        ref={track}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag(true);
          fromPointer(e);
        }}
        onPointerMove={(e) => drag && fromPointer(e)}
        onPointerUp={() => setDrag(false)}
        onPointerCancel={() => setDrag(false)}
        className="relative flex h-10 cursor-pointer touch-none items-center"
      >
        <div className="relative h-1.5 w-full rounded-full bg-muted">
          <div style={{ width: `${pct}%` }} className="absolute inset-y-0 start-0 rounded-full bg-primary" />
          <motion.div
            role="slider"
            tabIndex={0}
            aria-label={spec.label}
            aria-valuemin={spec.min}
            aria-valuemax={spec.max}
            aria-valuenow={Math.round(value)}
            aria-valuetext={`${Math.round(value)}${spec.unit}`}
            onKeyDown={onKey}
            animate={{ scale: drag ? 1.2 : 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 24 }}
            style={{ insetInlineStart: `${pct}%` }}
            className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border bg-card shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 rtl:translate-x-1/2"
          />
        </div>
      </div>
    </div>
  );
}
