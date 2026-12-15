// AI agent screen: watch an agent work in a mock browser window. A cursor glides
// through a short invoice flow (open the form, fill two fields, send) while the
// page reacts. Everything on screen is a pure function of one time value, so the
// timeline scrubber can jump anywhere, forwards or back. Three modes change the
// framing: Open (just watch), Teach (numbered click markers and step list so you
// can see what the agent is learning) and Record (a pulsing record dot, elapsed
// time and the markers). Plays on a loop while visible, pauses offscreen, and
// shows the final frame (still playable) under reduced motion. The scrubber is a
// real role="slider": arrow keys step 0.25s, Home/End jump.

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { CircleCheck, Eye, GraduationCap, MousePointer2, Pause, Play, Video } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

const DURATION = 8;
const KEYS: { t: number; x: number; y: number }[] = [
  { t: 0, x: 18, y: 72 }, { t: 1.0, x: 80, y: 23 }, { t: 2.2, x: 45, y: 43 }, { t: 3.6, x: 45, y: 43 },
  { t: 4.4, x: 45, y: 59 }, { t: 5.4, x: 45, y: 59 }, { t: 6.4, x: 66, y: 77 }, { t: 8, x: 72, y: 84 },
];
const CLICKS = [
  { t: 1.0, label: "Click “New invoice”" },
  { t: 2.2, label: "Focus the client field" },
  { t: 4.4, label: "Focus the amount field" },
  { t: 6.4, label: "Press “Send”" },
];
const CLIENT = "Northwind Ltd";
const AMOUNT = "1,280.00";

const ease = (k: number) => k * k * (3 - 2 * k);
function cursorAt(t: number) {
  for (let i = 1; i < KEYS.length; i++) {
    if (t <= KEYS[i].t) {
      const a = KEYS[i - 1], b = KEYS[i];
      const k = ease((t - a.t) / (b.t - a.t));
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
  }
  return KEYS[KEYS.length - 1];
}
const typed = (s: string, t: number, from: number, to: number) => s.slice(0, Math.round(Math.max(0, Math.min(1, (t - from) / (to - from))) * s.length));
const clock = (t: number) => `0:${String(Math.floor(t)).padStart(2, "0")}`;

type Mode = "open" | "teach" | "record";
const MODES: { id: Mode; label: string; icon: typeof Eye }[] = [
  { id: "open", label: "Open", icon: Eye },
  { id: "teach", label: "Teach", icon: GraduationCap },
  { id: "record", label: "Record", icon: Video },
];

export type AiAgentScreenProps = {
  defaultMode?: Mode;
  /** Playback speed multiplier. */
  speed?: number;
  autoPlay?: boolean;
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiAgentScreen({ defaultMode = "open", speed = 1, autoPlay = true, corner = 16, sound = true, className }: AiAgentScreenProps) {
  const [mode, setMode] = useState<Mode>(defaultMode);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const visible = useRef(false);
  const user = useRef(false);
  const reduce = useRef(false);
  const play = (n: Parameters<typeof playSound>[0], v?: number) => sound && playSound(n, v);

  useEffect(() => {
    reduce.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce.current) setT(DURATION);
    const io = new IntersectionObserver(([e]) => {
      visible.current = e.isIntersecting;
      if (!e.isIntersecting) setPlaying(false);
      else if (autoPlay && !reduce.current && !user.current) setPlaying(true);
    });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, [autoPlay]);

  // One rAF loop while playing; holds a beat at the end, then restarts.
  useEffect(() => {
    if (!playing) return;
    let raf = 0, last = performance.now(), hold = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT((cur) => {
        if (cur >= DURATION) {
          hold += dt;
          return hold > 1.4 ? ((hold = 0), 0) : cur;
        }
        return Math.min(DURATION, cur + dt * speed);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed]);

  const scrub = useRef<HTMLDivElement>(null);
  const seek = useCallback((e: React.PointerEvent) => {
    const r = scrub.current!.getBoundingClientRect();
    setT(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * DURATION);
  }, []);
  const dragging = useRef(false);

  const cur = cursorAt(t);
  const formOpen = t >= 1.1;
  const sent = t >= 6.5;
  const done = CLICKS.filter((c) => c.t <= t);
  const lastClick = done[done.length - 1];
  const since = lastClick ? t - lastClick.t : 9;
  const rec = mode === "record";
  const label = mode === "open" ? "Agent" : mode === "teach" ? "You" : "Recording";

  return (
    <div ref={root} style={{ borderRadius: corner }} className={cn("w-full max-w-md overflow-hidden border bg-card shadow-card", className)}>
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <div role="radiogroup" aria-label="Mode" className="flex rounded-full bg-muted p-0.5">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => {
                if (m.id !== mode) play(m.id === "record" ? "toggle-on" : "select");
                setMode(m.id);
              }}
              className={cn("relative flex min-h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", mode === m.id ? "text-foreground" : "text-muted-foreground")}
            >
              {mode === m.id && <motion.span layoutId="agent-mode" transition={{ type: "spring", stiffness: 520, damping: 36 }} className="absolute inset-0 rounded-full bg-card shadow-card" />}
              <m.icon className="relative size-3.5" /> <span className="relative">{m.label}</span>
            </button>
          ))}
        </div>
        <span className="ms-auto flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
          {rec && <span className="size-2 rounded-full bg-destructive motion-safe:animate-pulse" aria-hidden />}
          {rec ? `REC ${clock(t)}` : mode === "teach" ? `${done.length}/${CLICKS.length} steps` : "Watching"}
        </span>
      </div>

      <div className="p-2.5">
        <div className={cn("overflow-hidden rounded-xl border transition-shadow", rec && "shadow-[0_0_0_2px_var(--destructive)]")}>
          <div className="flex items-center gap-1.5 border-b bg-muted/60 px-2.5 py-1.5">
            <span className="size-2 rounded-full bg-border" /><span className="size-2 rounded-full bg-border" /><span className="size-2 rounded-full bg-border" />
            <span dir="ltr" className="ms-2 flex-1 truncate rounded-md bg-card px-2 py-0.5 text-[10px] text-muted-foreground">ledger.app/invoices</span>
          </div>
          <div dir="ltr" className="relative aspect-[16/10] overflow-hidden bg-background">
            <div className="absolute inset-y-0 start-0 w-[18%] space-y-2 border-e bg-card/70 p-2.5">
              {[70, 50, 60, 40].map((w, i) => <div key={i} style={{ width: `${w}%` }} className="h-1.5 rounded-full bg-muted" />)}
            </div>
            <div className="absolute inset-y-0 end-0 start-[18%] p-3">
              <div className="text-xs font-semibold">Invoices</div>
              <div className="mt-2 space-y-1.5">{[90, 74, 82].map((w, i) => <div key={i} style={{ width: `${w}%` }} className="h-2 rounded-full bg-muted" />)}</div>
              <div className="absolute end-3 top-[15%] rounded-lg bg-primary px-2.5 py-1.5 text-[10px] font-medium text-primary-foreground" style={{ transform: since < 0.18 && lastClick?.t === 1 ? "scale(0.94)" : undefined }}>New invoice</div>
            </div>
            <motion.div
              initial={false}
              animate={{ opacity: formOpen ? 1 : 0, y: formOpen ? 0 : 10, scale: formOpen ? 1 : 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              className="absolute left-[22%] top-[28%] w-[56%] rounded-xl border bg-card p-2.5 shadow-raised"
            >
              {sent ? (
                <div className="flex items-center gap-2 py-3 text-xs font-medium"><CircleCheck className="size-4 text-success" /> Invoice sent to {CLIENT}</div>
              ) : (
                <div className="space-y-2">
                  <div className="text-[10px] font-semibold">New invoice</div>
                  {[["Client", typed(CLIENT, t, 2.3, 3.5), t >= 2.2 && t < 4.4], ["Amount", typed(AMOUNT, t, 4.5, 5.3), t >= 4.4]].map(([l, v, f]) => (
                    <div key={String(l)}>
                      <div className="text-[9px] text-muted-foreground">{l}</div>
                      <div className={cn("flex h-5 items-center rounded-md border px-1.5 text-[10px]", f && "border-primary ring-2 ring-ring/30")}>{v}{f && <span className="ms-px h-2.5 w-px bg-foreground motion-safe:animate-pulse" />}</div>
                    </div>
                  ))}
                  <div className="ms-auto w-fit rounded-md bg-primary px-2 py-1 text-[10px] font-medium text-primary-foreground">Send</div>
                </div>
              )}
            </motion.div>
            {mode !== "open" && done.map((c, i) => {
              const p = cursorAt(c.t);
              return <span key={i} style={{ left: `${p.x}%`, top: `${p.y}%` }} className="absolute z-10 flex size-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-[9px] font-semibold tabular-nums text-primary-foreground shadow-card">{i + 1}</span>;
            })}
            {since < 0.5 && <span style={{ left: `${cur.x}%`, top: `${cur.y}%`, transform: `translate(-50%,-50%) scale(${0.3 + since * 3})`, opacity: 1 - since * 2 }} className="pointer-events-none absolute size-6 rounded-full border-2 border-primary" />}
            <div style={{ left: `${cur.x}%`, top: `${cur.y}%` }} className="pointer-events-none absolute z-20">
              <MousePointer2 className={cn("size-4 fill-foreground text-card drop-shadow", mode === "teach" && "fill-primary")} />
              <span className="ms-3 -mt-0.5 block w-fit whitespace-nowrap rounded-full bg-foreground px-1.5 py-px text-[9px] font-medium text-background">{label}</span>
            </div>
          </div>
        </div>
        {mode === "teach" && (
          <ol className="mt-2 space-y-0.5 text-xs" aria-label="Learned steps">
            {CLICKS.map((c, i) => (
              <li key={i} className={cn("flex items-center gap-2 rounded-lg px-2 py-1 transition-colors", c === lastClick ? "bg-accent text-accent-foreground" : c.t <= t ? "text-foreground" : "text-muted-foreground/60")}>
                <span className="tabular-nums">{i + 1}.</span> {c.label}
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="flex items-center gap-2 border-t px-2 py-1.5">
        <button
          type="button"
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => {
            user.current = true;
            play(playing ? "release" : "press");
            if (!playing && t >= DURATION) setT(0);
            setPlaying((p) => !p);
          }}
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        <div
          ref={scrub}
          role="slider"
          tabIndex={0}
          aria-label="Timeline"
          aria-valuemin={0}
          aria-valuemax={DURATION}
          aria-valuenow={Math.round(t * 10) / 10}
          aria-valuetext={`${clock(t)} of ${clock(DURATION)}`}
          dir="ltr"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            dragging.current = true;
            user.current = true;
            setPlaying(false);
            seek(e);
          }}
          onPointerMove={(e) => dragging.current && seek(e)}
          onPointerUp={() => {
            dragging.current = false;
            play("tick", t / DURATION);
          }}
          onKeyDown={(e) => {
            const d = e.key === "ArrowRight" ? 0.25 : e.key === "ArrowLeft" ? -0.25 : 0;
            if (e.key === "Home") setT(0);
            else if (e.key === "End") setT(DURATION);
            else if (d) setT((x) => Math.min(DURATION, Math.max(0, x + d)));
            else return;
            e.preventDefault();
            play("tick", t / DURATION);
          }}
          className="relative flex h-10 flex-1 cursor-pointer touch-none items-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <div className="relative h-1.5 w-full rounded-full bg-muted">
            <div style={{ width: `${(t / DURATION) * 100}%` }} className="absolute inset-y-0 start-0 rounded-full bg-primary" />
            {CLICKS.map((c, i) => <span key={i} style={{ left: `${(c.t / DURATION) * 100}%` }} className="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/40" />)}
            <span style={{ left: `${(t / DURATION) * 100}%` }} className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border bg-card shadow-raised" />
          </div>
        </div>
        <span className="w-14 shrink-0 text-end text-xs tabular-nums text-muted-foreground">{clock(t)} / {clock(DURATION)}</span>
      </div>
    </div>
  );
}
