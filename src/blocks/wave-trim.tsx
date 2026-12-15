// Wave trim: trim an audio clip by dragging the two handles of a selection
// over its waveform, or drag the selection itself to slide it (the selection
// is a keyboard slider too). The handles
// swell while held and the clip outside the selection dims. Press play to
// hear (see) the trimmed part: a playhead sweeps through it. Each handle is
// a keyboard slider (arrows step 0.1 s, Shift steps 1 s). The waveform is a
// timeline, so it stays left-to-right in RTL.

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { motion } from "motion/react";
import { Pause, Play } from "lucide-react";

import { cn } from "@/lib/cn";

export type WaveTrimProps = {
  /** Clip length in seconds. */
  duration?: number;
  defaultRange?: [number, number];
  onChange?: (range: [number, number]) => void;
  /** Shortest selection allowed, in seconds. */
  minLength?: number;
  /** Number of bars in the waveform. */
  bars?: number;
  /** Corner radius in px. */
  corner?: number;
  label?: string;
  className?: string;
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

function makeWave(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const t = i / count;
    const env = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.6;
    const beat = 0.55 + 0.45 * Math.abs(Math.sin(i * 0.9)) * Math.abs(Math.cos(i * 0.23));
    return Math.max(0.1, env * beat);
  });
}

type Grab = { kind: "start" | "end" | "move"; id: number; x0: number; range0: [number, number] };

export function WaveTrim({
  duration = 30,
  defaultRange = [6, 19],
  onChange,
  minLength = 2,
  bars = 64,
  corner = 12,
  label = "Voice memo",
  className,
}: WaveTrimProps) {
  const wave = useMemo(() => makeWave(bars), [bars]);
  const [range, setRange] = useState<[number, number]>(defaultRange);
  const [grab, setGrab] = useState<Grab | null>(null);
  const [playing, setPlaying] = useState(false);
  const [head, setHead] = useState(range[0]);
  const track = useRef<HTMLDivElement>(null);

  const update = (next: [number, number]) => {
    const r: [number, number] = [Math.round(next[0] * 10) / 10, Math.round(next[1] * 10) / 10];
    setRange(r);
    onChange?.(r);
  };
  const setStart = (v: number) => update([Math.max(0, Math.min(range[1] - minLength, v)), range[1]]);
  const setEnd = (v: number) => update([range[0], Math.min(duration, Math.max(range[0] + minLength, v))]);

  // Preview playback: sweep the playhead through the selection, then stop.
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const dt = (now - last) / 1000;
      last = now;
      setHead((h) => h + dt);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  useEffect(() => {
    if (playing && head >= range[1]) {
      setPlaying(false);
      setHead(range[0]);
    }
  }, [head, playing, range]);

  const toTime = (px: number) => (px / (track.current?.clientWidth || 1)) * duration;
  const onDown = (kind: Grab["kind"]) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setGrab({ kind, id: e.pointerId, x0: e.clientX, range0: range });
    setPlaying(false);
  };
  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (!grab || grab.id !== e.pointerId) return;
    const dt = toTime(e.clientX - grab.x0);
    const [a, b] = grab.range0;
    if (grab.kind === "start") update([Math.max(0, Math.min(b - minLength, a + dt)), b]);
    else if (grab.kind === "end") update([a, Math.min(duration, Math.max(a + minLength, b + dt))]);
    else {
      const shift = Math.max(-a, Math.min(duration - b, dt));
      update([a + shift, b + shift]);
    }
  };
  const onUp = () => {
    setGrab(null);
    setHead(range[0]);
  };

  const pct = (t: number) => `${(t / duration) * 100}%`;
  const keys = (set: (v: number) => void, value: number) => (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 1 : 0.1;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") set(value + step);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") set(value - step);
    else if (e.key === "Home") set(0);
    else if (e.key === "End") set(duration);
    else return;
    e.preventDefault();
  };
  const handle = (kind: "start" | "end") => (
    <motion.div
      role="slider"
      tabIndex={0}
      aria-label={kind === "start" ? "Trim start" : "Trim end"}
      aria-valuemin={kind === "start" ? 0 : range[0] + minLength}
      aria-valuemax={kind === "start" ? range[1] - minLength : duration}
      aria-valuenow={kind === "start" ? range[0] : range[1]}
      aria-valuetext={fmt(kind === "start" ? range[0] : range[1])}
      onKeyDown={kind === "start" ? keys(setStart, range[0]) : keys(setEnd, range[1])}
      onPointerDown={onDown(kind)}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className={cn(
        "pointer-events-auto absolute -inset-y-1 z-10 flex w-4 cursor-ew-resize touch-none items-center justify-center bg-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        kind === "start" ? "-left-4" : "-right-4",
      )}
      style={kind === "start" ? { borderRadius: `${corner}px 0 0 ${corner}px` } : { borderRadius: `0 ${corner}px ${corner}px 0` }}
      animate={{ scaleY: grab?.kind === kind ? 1.08 : 1, scaleX: grab?.kind === kind ? 1.2 : 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 25 }}
    >
      {/* A wider invisible hit area so the handle is easy to catch. */}
      <span className="absolute -inset-x-3 inset-y-0" />
      <span className="h-4 w-0.5 rounded-full bg-primary-foreground/80" />
    </motion.div>
  );

  return (
    <div className={cn("flex w-[19rem] flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 text-start">
          <div className="truncate text-sm font-semibold">{label}</div>
          <div dir="ltr" className="text-xs tabular-nums text-muted-foreground">
            {fmt(range[0])} – {fmt(range[1])} · {(range[1] - range[0]).toFixed(1)}s
          </div>
        </div>
        <motion.button
          type="button"
          aria-label={playing ? "Pause preview" : "Play trimmed clip"}
          whileTap={{ scale: 0.88 }}
          onClick={() => {
            if (!playing) setHead(range[0]);
            setPlaying(!playing);
          }}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 translate-x-px fill-current" />}
        </motion.button>
      </div>

      <div dir="ltr" className="px-4">
        <div ref={track} className="relative h-14">
          {/* Waveform: bars inside the selection are full colour. */}
          <div aria-hidden className="absolute inset-0 flex items-center gap-[2px]">
            {wave.map((h, i) => {
              const t = ((i + 0.5) / bars) * duration;
              const inside = t >= range[0] && t <= range[1];
              const played = playing && t <= head && inside;
              return (
                <span
                  key={i}
                  className={cn("flex-1 rounded-full transition-colors duration-150", played ? "bg-primary" : inside ? "bg-foreground/70" : "bg-muted-foreground/25")}
                  style={{ height: `${h * 80}%` }}
                />
              );
            })}
          </div>

          {/* The selection frame; drag its body to slide it. */}
          <div
            role="slider"
            tabIndex={0}
            aria-label="Selection position"
            aria-valuemin={0}
            aria-valuemax={Math.round((duration - (range[1] - range[0])) * 10) / 10}
            aria-valuenow={range[0]}
            aria-valuetext={`${fmt(range[0])} to ${fmt(range[1])}`}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 1 : 0.1;
              const len = range[1] - range[0];
              let a: number | null = null;
              if (e.key === "ArrowRight" || e.key === "ArrowUp") a = range[0] + step;
              else if (e.key === "ArrowLeft" || e.key === "ArrowDown") a = range[0] - step;
              else if (e.key === "Home") a = 0;
              else if (e.key === "End") a = duration - len;
              if (a === null) return;
              e.preventDefault();
              a = Math.max(0, Math.min(duration - len, a));
              update([a, a + len]);
            }}
            className={cn("absolute inset-y-0 touch-none border-y-[3px] border-primary focus-visible:outline-none focus-visible:bg-primary/10", grab?.kind === "move" ? "cursor-grabbing" : "cursor-grab")}
            style={{ left: pct(range[0]), right: `calc(100% - ${pct(range[1])})` }}
            onPointerDown={onDown("move")}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />
          {/* Handles are siblings of the selection, not children, so each stays its own slider. */}
          <div className="pointer-events-none absolute inset-y-0" style={{ left: pct(range[0]), right: `calc(100% - ${pct(range[1])})` }}>
            {handle("start")}
            {handle("end")}
          </div>

          {playing && <div aria-hidden className="pointer-events-none absolute -inset-y-1.5 w-0.5 rounded-full bg-foreground" style={{ left: pct(head) }} />}
        </div>
      </div>
    </div>
  );
}
