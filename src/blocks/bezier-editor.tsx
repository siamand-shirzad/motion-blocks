// Bezier editor: design a CSS cubic-bezier() easing curve by dragging its two control handles. The graph
// shows progress against time, with room above and below for overshoot and anticipation. A live preview
// below runs the curve on an element (slide, scale or fade) over a chosen duration and loops; pause it and
// scrub to inspect any moment, a dot on the graph follows. Keep two curves (A and B) and compare them side
// by side on the same track. Pick a preset (it morphs the handles into place), type exact numbers, or hold
// shift to snap to 0.05. Copy the cubic-bezier() value or a ready-made transition.
// Accessibility: each handle is a focusable slider-like control (arrow keys move it by 0.01, shift 0.1),
// every value is also a labelled number field, the loop stops for reduced motion and when scrolled away.

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate } from "motion/react";
import { Check, Copy, Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { playSound, type SoundName } from "@/lib/sound";


// ---- shared helpers (kept inline so this file stays copy-paste) ---------------
export type Vec = { x: number; y: number };

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const prefersReduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useSfx(sound: boolean) {
  return useCallback(
    (name: SoundName, value?: number) => {
      if (sound) playSound(name, value);
    },
    [sound],
  );
}


// ---- bezier editor ---------------------------------------------------------------
/** [x1, y1, x2, y2]: x between 0 and 1, y between -0.5 and 1.6, exactly as in CSS cubic-bezier(). */
export type Curve = [number, number, number, number];
export type BezierEditorProps = {
  defaultCurves?: [Curve, Curve];
  onChange?: (curves: [Curve, Curve]) => void;
  /** Length of one run of the preview, in ms. */
  duration?: number;
  /** Show the second curve for side-by-side comparison. */
  compare?: boolean;
  autoplay?: boolean;
  sound?: boolean;
  className?: string;
};

const PRESETS: { name: string; curve: Curve }[] = [
  { name: "Ease", curve: [0.25, 0.1, 0.25, 1] },
  { name: "Ease in", curve: [0.42, 0, 1, 1] },
  { name: "Ease out", curve: [0, 0, 0.58, 1] },
  { name: "Ease in-out", curve: [0.65, 0, 0.35, 1] },
  { name: "Snappy", curve: [0.2, 0.9, 0.1, 1] },
  { name: "Overshoot", curve: [0.34, 1.56, 0.64, 1] },
  { name: "Anticipate", curve: [0.6, -0.4, 0.74, 0.05] },
  { name: "Springy", curve: [0.5, 1.5, 0.5, 0.9] },
];

const Y_MIN = -0.5;
const Y_MAX = 1.6;
const SIZE = 150;
const OX = 105;
const OY = 8;
const px = (v: number) => OX + v * SIZE;
const py = (v: number) => OY + (Y_MAX - v) * SIZE;
const r2 = (n: number) => Math.round(n * 100) / 100;
const css = (c: Curve) => `cubic-bezier(${c.map((n) => r2(n)).join(", ")})`;

/** Progress for a time fraction t: solve x(s) = t on the Bezier by bisection, then read y(s). */
function ease(c: Curve, t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const bez = (a: number, b: number, s: number) => 3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s * s * b + s ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2;
    if (bez(c[0], c[2], mid) < t) lo = mid;
    else hi = mid;
  }
  const s = (lo + hi) / 2;
  return bez(c[1], c[3], s);
}

type Look = "slide" | "scale" | "fade";

function Handle({ cx, cy, now, label, valueText, color, onKey, onDown, active }: { cx: number; cy: number; now: number; label: string; valueText: string; color: string; onKey: (dx: number, dy: number) => void; onDown: (e: ReactPointerEvent<SVGGElement>) => void; active: boolean }) {
  return (
    <g
      tabIndex={0}
      role="slider"
      aria-label={label}
      aria-valuetext={valueText}
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={r2(now)}
      onPointerDown={onDown}
      onKeyDown={(e) => {
        const s = e.shiftKey ? 0.1 : 0.01;
        const d: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] };
        if (d[e.key]) {
          e.preventDefault();
          onKey(d[e.key][0], d[e.key][1]);
        }
      }}
      className="cursor-grab outline-none active:cursor-grabbing [&:focus-visible>circle:nth-child(2)]:stroke-ring [&:focus-visible>circle:nth-child(2)]:stroke-[5]"
    >
      <circle cx={cx} cy={cy} r={24} fill="transparent" />
      <circle cx={cx} cy={cy} r={active ? 11 : 9} fill="var(--card)" stroke={color} strokeWidth={3.5} style={{ transition: "r 120ms" }} />
      <circle cx={cx} cy={cy} r={3.2} fill={color} />
    </g>
  );
}

export function BezierEditor({
  defaultCurves = [[0.34, 1.56, 0.64, 1], [0.25, 0.1, 0.25, 1]],
  onChange,
  duration = 1400,
  compare = true,
  autoplay = true,
  sound = true,
  className,
}: BezierEditorProps) {
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const sfx = useSfx(sound);
  const [curves, setCurves] = useState<[Curve, Curve]>(defaultCurves);
  const cur = useRef(curves);
  cur.current = curves;
  const [which, setWhich] = useState<0 | 1>(0);
  const [drag, setDrag] = useState<null | { i: 0 | 1 }>(null);
  const [look, setLook] = useState<Look>("slide");
  const [dur, setDur] = useState(duration);
  const [playing, setPlaying] = useState(autoplay && !prefersReduced());
  const [p, setP] = useState(0);
  const pRef = useRef(0);
  pRef.current = p;
  const [copied, setCopied] = useState("");
  const morph = useRef<{ stop: () => void } | null>(null);
  const lastTick = useRef(0);
  const copyTimer = useRef(0);

  useEffect(() => setDur(duration), [duration]);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const commit = useCallback((next: [Curve, Curve]) => {
    cur.current = next;
    setCurves(next);
    onChangeRef.current?.(next);
  }, []);
  const setCurve = useCallback((w: 0 | 1, c: Curve) => {
    const next: [Curve, Curve] = w === 0 ? [c, cur.current[1]] : [cur.current[0], c];
    commit(next);
  }, [commit]);

  // ---- preview clock: loops while visible, still when motion is reduced ----
  const visible = useRef(true);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([en]) => (visible.current = en.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return;
    const loop = !prefersReduced();
    let raf = 0;
    let last = performance.now();
    let t = pRef.current >= 1 ? 0 : pRef.current * dur;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(now - last, 64);
      last = now;
      if (!visible.current) return;
      t += dt;
      if (!loop && t >= dur) {
        setP(1);
        setPlaying(false);
        return;
      }
      setP(clamp((t % (dur + 650)) / dur, 0, 1));
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, dur]);

  // ---- dragging a handle ----
  const toValue = (e: { clientX: number; clientY: number }) => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return { x: 0, y: 0 };
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: (pt.x - OX) / SIZE, y: Y_MAX - (pt.y - OY) / SIZE };
  };
  const startDrag = (w: 0 | 1, handle: 0 | 1) => (e: ReactPointerEvent<SVGGElement>) => {
    e.preventDefault();
    morph.current?.stop();
    (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(e.pointerId);
    (e.currentTarget as unknown as HTMLElement).focus?.();
    setWhich(w);
    setDrag({ i: handle });
    dragRef.current = { w, handle, id: e.pointerId };
    sfx("press", 0.5);
  };
  const dragRef = useRef<{ w: 0 | 1; handle: 0 | 1; id: number } | null>(null);
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const v = toValue(e);
    const step = e.shiftKey ? 0.05 : 0.01;
    const snap = (n: number) => Math.round(n / step) * step;
    const x = clamp(snap(v.x), 0, 1);
    const y = clamp(snap(v.y), Y_MIN, Y_MAX);
    const c = [...cur.current[d.w]] as Curve;
    if (d.handle === 0) {
      c[0] = x;
      c[1] = y;
    } else {
      c[2] = x;
      c[3] = y;
    }
    if (e.shiftKey) {
      const cell = Math.round(x * 10) * 10 + Math.round(y * 10);
      if (cell !== lastTick.current) {
        lastTick.current = cell;
        sfx("tick", clamp(y / 1.6, 0, 1));
      }
    }
    setCurve(d.w, c);
  };
  const endDrag = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragRef.current?.id !== e.pointerId) return;
    dragRef.current = null;
    setDrag(null);
    sfx("release", 0.5);
  };
  const nudge = (w: 0 | 1, handle: 0 | 1) => (dx: number, dy: number) => {
    morph.current?.stop();
    const c = [...cur.current[w]] as Curve;
    const i = handle * 2;
    c[i] = clamp(r2(c[i] + dx), 0, 1);
    c[i + 1] = clamp(r2(c[i + 1] + dy), Y_MIN, Y_MAX);
    setCurve(w, c);
    sfx("tick", clamp(c[i + 1] / 1.6, 0, 1));
  };

  const applyPreset = (c: Curve) => {
    morph.current?.stop();
    sfx("select");
    const from = [...cur.current[which]] as Curve;
    if (prefersReduced()) return setCurve(which, c);
    morph.current = animate(0, 1, {
      type: "spring", stiffness: 220, damping: 20,
      onUpdate: (t) => setCurve(which, from.map((v, i) => v + (c[i] - v) * t) as Curve),
      onComplete: () => setCurve(which, c),
    });
    setPlaying(true);
  };
  useEffect(() => () => morph.current?.stop(), []);

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* clipboard can be blocked; the text is still on screen */
    }
    sfx("success");
    setCopied(key);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied((c) => (c === key ? "" : c)), 1400);
  };

  const shown: (0 | 1)[] = compare ? [0, 1] : [0];
  const tone = ["var(--primary)", "var(--chart-2)"] as const;
  const names = ["A", "B"] as const;
  const value = css(curves[which]);
  const paths = (c: Curve) => `M${px(0)} ${py(0)}C${px(c[0])} ${py(c[1])} ${px(c[2])} ${py(c[3])} ${px(1)} ${py(1)}`;
  const thumbY = (v: number) => 21 - (v - Y_MIN) * (18 / (Y_MAX - Y_MIN));
  const fieldCls = "h-10 w-full min-w-0 rounded-xl border bg-card px-2 text-center text-sm tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  const lane = (w: 0 | 1) => {
    const e = ease(curves[w], p);
    const ball = look === "slide" ? { left: `calc((100% - 1.75rem) * ${e})` } : { left: "calc(50% - 0.875rem)", transform: look === "scale" ? `scale(${0.35 + e * 0.9})` : undefined, opacity: look === "fade" ? clamp(e, 0, 1) : 1 };
    return (
      <div key={w} className="relative h-7 rounded-full bg-muted/70" aria-hidden>
        <span className="absolute inset-y-0 start-2 end-2 my-auto h-px bg-border" />
        <span className="absolute top-1/2 size-7 -translate-y-1/2 rounded-full shadow-card" style={{ ...ball, background: tone[w] }} />
      </div>
    );
  };

  return (
    <div ref={root} className={cn("@container relative flex h-full w-full flex-col gap-2 overflow-hidden bg-background p-3 @min-[640px]:flex-row @min-[640px]:gap-4 @min-[640px]:p-5", className)}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <code dir="ltr" className="min-w-0 truncate rounded-lg bg-muted px-2.5 py-1.5 text-xs text-foreground" aria-live="polite">{value}</code>
          <button
            type="button"
            onClick={() => copy(value, "css")}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border bg-card px-3 text-xs font-medium shadow-card transition-transform hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-95 @max-[480px]:h-9"
          >
            {copied === "css" ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
            {copied === "css" ? "Copied" : "Copy CSS"}
          </button>
        </div>

        <div dir="ltr" className="relative min-h-0 flex-1 rounded-2xl border bg-card shadow-card">
          <svg ref={svg} viewBox="0 0 360 331" className="size-full touch-none select-none" onPointerMove={onMove} onPointerUp={endDrag} onPointerCancel={endDrag} role="group" aria-label="Easing curve graph">
            {[0, 0.25, 0.5, 0.75, 1].map((g) => (
              <g key={g} stroke="var(--border)" strokeWidth={1}>
                <line x1={px(g)} y1={py(Y_MIN)} x2={px(g)} y2={py(Y_MAX)} opacity={0.6} />
              </g>
            ))}
            {[-0.5, 0, 0.5, 1, 1.5].map((g) => (
              <line key={g} x1={px(0) - 24} y1={py(g)} x2={px(1) + 24} y2={py(g)} stroke="var(--border)" strokeWidth={g === 0 || g === 1 ? 1.6 : 1} opacity={g === 0 || g === 1 ? 1 : 0.6} />
            ))}
            <rect x={px(0)} y={py(1)} width={SIZE} height={SIZE} fill="none" stroke="var(--border)" strokeWidth={1.2} strokeDasharray="3 4" />
            <text x={px(0)} y={py(0) + 14} fontSize={10} fill="var(--muted-foreground)" textAnchor="middle">0</text>
            <text x={px(1)} y={py(0) + 14} fontSize={10} fill="var(--muted-foreground)" textAnchor="middle">time</text>
            <text x={px(0) - 8} y={py(1) + 3} fontSize={10} fill="var(--muted-foreground)" textAnchor="end">1</text>
            <text x={px(0) - 8} y={py(0) + 3} fontSize={10} fill="var(--muted-foreground)" textAnchor="end">0</text>

            {shown.map((w) => {
              const c = curves[w];
              const on = w === which;
              return (
                <g key={w} opacity={on ? 1 : 0.55}>
                  <path d={paths(c)} fill="none" stroke={tone[w]} strokeWidth={on ? 4 : 3} strokeLinecap="round" strokeDasharray={on ? undefined : "1 7"} />
                  {on && (
                    <>
                      <line x1={px(0)} y1={py(0)} x2={px(c[0])} y2={py(c[1])} stroke={tone[w]} strokeWidth={1.8} opacity={0.6} />
                      <line x1={px(1)} y1={py(1)} x2={px(c[2])} y2={py(c[3])} stroke={tone[w]} strokeWidth={1.8} opacity={0.6} />
                    </>
                  )}
                  <circle cx={px(p)} cy={py(ease(c, p))} r={5} fill={tone[w]} stroke="var(--card)" strokeWidth={2} />
                </g>
              );
            })}
            <circle cx={px(0)} cy={py(0)} r={4.5} fill="var(--muted-foreground)" />
            <circle cx={px(1)} cy={py(1)} r={4.5} fill="var(--muted-foreground)" />
            {shown.map((w) => {
              if (w !== which) return null;
              const c = curves[w];
              return (
                <g key={`h${w}`}>
                  <Handle cx={px(c[0])} cy={py(c[1])} now={c[0]} color={tone[w]} label={`Curve ${names[w]} first handle`} valueText={`x ${r2(c[0])}, y ${r2(c[1])}`} onKey={nudge(w, 0)} onDown={startDrag(w, 0)} active={drag?.i === 0} />
                  <Handle cx={px(c[2])} cy={py(c[3])} now={c[2]} color={tone[w]} label={`Curve ${names[w]} second handle`} valueText={`x ${r2(c[2])}, y ${r2(c[3])}`} onKey={nudge(w, 1)} onDown={startDrag(w, 1)} active={drag?.i === 1} />
                </g>
              );
            })}
          </svg>
          {compare && (
            <div className="absolute start-2 top-2 flex rounded-xl bg-muted/80 p-0.5 backdrop-blur" role="tablist" aria-label="Curve to edit">
              {shown.map((w) => (
                <button
                  key={w}
                  type="button"
                  role="tab"
                  aria-selected={which === w}
                  onClick={() => { morph.current?.stop(); setWhich(w); sfx("tick", 0.5); }}
                  className={cn("flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-[10px] px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", which === w ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}
                >
                  <span className="size-2.5 rounded-full" style={{ background: tone[w] }} />
                  {names[w]}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={playing ? "Pause preview" : "Play preview"}
            onClick={() => {
              if (!playing && p >= 1) setP(0);
              setPlaying(!playing);
              sfx(playing ? "toggle-off" : "toggle-on");
            }}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-card transition-transform focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-90 @max-[480px]:size-9"
          >
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
          <div dir="ltr" className="flex min-w-0 flex-1 flex-col gap-1.5">
            {shown.map(lane)}
          </div>
        </div>
      </div>

      <div className="flex w-full shrink-0 flex-col gap-3 @max-[640px]:hidden @min-[640px]:w-64">
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">Curve {names[which]}</p>
          <div className="grid grid-cols-4 gap-1.5" dir="ltr">
            {(["x1", "y1", "x2", "y2"] as const).map((n, i) => (
              <label key={n} className="flex flex-col items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                {n}
                <input
                  type="number"
                  step={0.01}
                  min={i % 2 ? Y_MIN : 0}
                  max={i % 2 ? Y_MAX : 1}
                  value={r2(curves[which][i])}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isFinite(v)) return;
                    morph.current?.stop();
                    const c = [...curves[which]] as Curve;
                    c[i] = clamp(v, i % 2 ? Y_MIN : 0, i % 2 ? Y_MAX : 1);
                    setCurve(which, c);
                  }}
                  className={fieldCls}
                />
              </label>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">Presets</p>
          <div className="grid grid-cols-2 gap-1.5">
            {PRESETS.map((pr) => {
              const on = pr.curve.every((v, i) => Math.abs(v - curves[which][i]) < 0.005);
              return (
                <button
                  key={pr.name}
                  type="button"
                  aria-pressed={on}
                  onClick={() => applyPreset(pr.curve)}
                  className={cn("flex h-11 items-center gap-2 rounded-xl border bg-card px-2 text-start text-xs font-medium transition-[background-color,transform] hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-95", on && "border-primary bg-accent text-accent-foreground")}
                >
                  <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden>
                    <path d={`M3 ${thumbY(0)}C${3 + pr.curve[0] * 18} ${thumbY(pr.curve[1])} ${3 + pr.curve[2] * 18} ${thumbY(pr.curve[3])} 21 ${thumbY(1)}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" opacity={0.85} />
                  </svg>
                  <span className="truncate">{pr.name}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-0.5" role="radiogroup" aria-label="Preview style">
          {(["slide", "scale", "fade"] as Look[]).map((l) => (
            <button key={l} type="button" role="radio" aria-checked={look === l} onClick={() => { setLook(l); sfx("tick", 0.5); }} className={cn("h-9 rounded-[10px] text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", look === l ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}>{l}</button>
          ))}
        </div>
        <label className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="w-14 shrink-0">Duration</span>
          <input type="range" min={300} max={3000} step={50} value={dur} onChange={(e) => setDur(Number(e.target.value))} aria-label="Preview duration" className="h-10 min-w-0 flex-1 accent-primary" />
          <span className="w-12 text-end tabular-nums">{dur}ms</span>
        </label>
        <button
          type="button"
          onClick={() => copy(`transition: transform ${dur}ms ${value};`, "tr")}
          className="flex h-10 items-center justify-center gap-2 rounded-xl border bg-card text-xs font-medium shadow-card transition-transform hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-95"
        >
          {copied === "tr" ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          {copied === "tr" ? "Copied" : "Copy as transition"}
        </button>
      </div>
    </div>
  );
}
