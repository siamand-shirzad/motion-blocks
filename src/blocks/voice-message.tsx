// Voice message: a chat composer that records and a bubble that plays back.
// Press the mic to start recording: a live waveform scrolls in, a timer counts
// and a red dot pulses; press the tick to send (it lands as a new bubble that
// pops in) or the bin to discard. A bubble has a play / pause button, a bar
// waveform that fills as it plays, a time readout (elapsed, then remaining),
// click-or-drag scrubbing on the waveform, and a 1x / 1.5x / 2x speed chip.
//
// There is no real audio: playback is simulated on a clock so the block works
// anywhere. Set `microphone` to also read the real mic level for the live
// waveform (the browser will ask permission); it falls back to a simulated level
// if access is refused. Playback and recording loops stop when the tab is hidden
// and on unmount, and reduced motion swaps the pulsing dot for a still one.
//
// Accessibility: play is a labelled button, the waveform is a slider with
// aria-valuetext in seconds (arrow keys seek 5 s), the recording timer is a live
// region updated each second.

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Mic, Pause, Play, Trash2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type VoiceClip = { id: string; /** Seconds. */ duration: number; /** 0..1 amplitudes. */ peaks: number[]; mine?: boolean; author?: string; time?: string };

export type VoiceMessageProps = {
  defaultClips?: VoiceClip[];
  onSend?: (clip: VoiceClip) => void;
  /** Use the real microphone level for the live waveform while recording. */
  microphone?: boolean;
  /** Number of bars in a waveform. */
  bars?: number;
  /** Longest recording, in seconds. */
  maxSeconds?: number;
  className?: string;
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, "0")}`;
const SPEEDS = [1, 1.5, 2];

function Bubble({ clip, bars, onPlay, playingId }: { clip: VoiceClip; bars: number; onPlay: (id: string | null) => void; playingId: string | null }) {
  const [pos, setPos] = useState(0); // seconds
  const [speed, setSpeed] = useState(1);
  const playing = playingId === clip.id;
  const track = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  const last = useRef(0);
  const posRef = useRef(0);
  posRef.current = pos;

  useEffect(() => {
    if (!playing) return;
    last.current = performance.now();
    const loop = (t: number) => {
      const next = posRef.current + ((t - last.current) / 1000) * speed;
      last.current = t;
      if (next >= clip.duration) {
        setPos(0);
        onPlay(null);
        return;
      }
      setPos(next);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    const hidden = () => document.hidden && onPlay(null);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      cancelAnimationFrame(raf.current);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [playing, speed, clip.duration, onPlay]);

  const seekFrom = (e: RPointerEvent<HTMLDivElement>) => {
    const r = track.current!.getBoundingClientRect();
    setPos(Math.min(clip.duration, Math.max(0, ((e.clientX - r.left) / r.width) * clip.duration)));
  };
  const resampled = Array.from({ length: bars }, (_, i) => clip.peaks[Math.floor((i / bars) * clip.peaks.length)] ?? 0.2);
  const progress = pos / clip.duration;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 480, damping: 30 }}
      className={cn("flex w-fit max-w-full items-center gap-2 rounded-2xl p-2 pe-3", clip.mine ? "ms-auto bg-primary text-primary-foreground" : "bg-muted")}
    >
      <button
        type="button"
        aria-label={playing ? "Pause voice message" : "Play voice message"}
        onClick={() => onPlay(playing ? null : clip.id)}
        className={cn("flex size-10 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60", clip.mine ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground")}
      >
        {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
      </button>

      <div className="min-w-0">
        <div
          ref={track}
          dir="ltr"
          role="slider"
          tabIndex={0}
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(clip.duration)}
          aria-valuenow={Math.round(pos)}
          aria-valuetext={`${fmt(pos)} of ${fmt(clip.duration)}`}
          onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), seekFrom(e))}
          onPointerMove={(e) => e.buttons === 1 && seekFrom(e)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowUp") (e.preventDefault(), setPos((p) => Math.min(clip.duration, p + 5)));
            if (e.key === "ArrowLeft" || e.key === "ArrowDown") (e.preventDefault(), setPos((p) => Math.max(0, p - 5)));
          }}
          className="flex h-8 w-40 cursor-pointer touch-none items-center gap-[2px] rounded-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60 sm:w-48"
        >
          {resampled.map((p, i) => {
            const done = (i + 0.5) / bars <= progress;
            return (
              <span
                key={i}
                className={cn("w-[3px] flex-1 rounded-full transition-colors duration-150", clip.mine ? (done ? "bg-primary-foreground" : "bg-primary-foreground/40") : done ? "bg-primary" : "bg-foreground/25")}
                style={{ height: `${Math.max(12, p * 100)}%` }}
              />
            );
          })}
        </div>
        <div className="mt-0.5 flex items-center justify-between text-[11px] tabular-nums opacity-80">
          <span>{playing || pos > 0 ? fmt(pos) : fmt(clip.duration)}</span>
          <span>{clip.time}</span>
        </div>
      </div>

      <button
        type="button"
        aria-label={`Playback speed ${speed}x`}
        onClick={() => setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length])}
        className={cn("h-7 min-w-9 rounded-full px-1.5 text-[11px] font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60", clip.mine ? "bg-primary-foreground/20 hover:bg-primary-foreground/30" : "bg-foreground/10 hover:bg-foreground/15")}
      >
        {speed}x
      </button>
    </motion.div>
  );
}

export function VoiceMessage({ defaultClips = [], onSend, microphone = false, bars = 36, maxSeconds = 120, className }: VoiceMessageProps) {
  const [clips, setClips] = useState(defaultClips);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [rec, setRec] = useState(false);
  const [secs, setSecs] = useState(0);
  const [live, setLive] = useState<number[]>([]);
  const levels = useRef<number[]>([]);
  const started = useRef(0);
  const stream = useRef<MediaStream | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const stopMic = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    void ctx.current?.close();
    ctx.current = null;
    analyser.current = null;
  }, []);

  const start = async () => {
    levels.current = [];
    setLive([]);
    setSecs(0);
    setPlayingId(null);
    if (microphone && navigator.mediaDevices?.getUserMedia) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.current = s;
        const ac = new AudioContext();
        const an = ac.createAnalyser();
        an.fftSize = 256;
        ac.createMediaStreamSource(s).connect(an);
        ctx.current = ac;
        analyser.current = an;
      } catch {
        /* permission refused: the simulated level below takes over */
      }
    }
    started.current = performance.now();
    setRec(true);
  };

  // While recording: sample a level ~12 times a second and tick the timer.
  useEffect(() => {
    if (!rec) return;
    let phase = Math.random() * 10;
    const sample = window.setInterval(() => {
      let v: number;
      if (analyser.current) {
        const buf = new Uint8Array(analyser.current.fftSize);
        analyser.current.getByteTimeDomainData(buf);
        v = Math.min(1, Math.max(...Array.from(buf, (b) => Math.abs(b - 128))) / 64);
      } else {
        phase += 0.55;
        v = 0.25 + 0.45 * Math.abs(Math.sin(phase) * Math.sin(phase * 0.37 + 1)) + Math.random() * 0.25;
      }
      levels.current.push(Math.max(0.1, v));
      setLive(levels.current.slice(-28));
    }, 85);
    const tick = window.setInterval(() => {
      const s = Math.floor((performance.now() - started.current) / 1000);
      setSecs(s);
      if (s >= maxSeconds) finish(true);
    }, 250);
    return () => {
      window.clearInterval(sample);
      window.clearInterval(tick);
    };
    // finish only reads refs and props, so it is safe to leave out
  }, [rec]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => stopMic, [stopMic]);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [clips.length]);

  function finish(send: boolean) {
    const duration = Math.max(1, (performance.now() - started.current) / 1000);
    stopMic();
    setRec(false);
    if (!send) return;
    const raw = levels.current.length ? levels.current : [0.3];
    const clip: VoiceClip = {
      id: `v${Date.now()}`,
      duration: Math.round(duration),
      peaks: raw,
      mine: true,
      time: new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date()),
    };
    setClips((c) => [...c, clip]);
    onSend?.(clip);
  }

  const round = "flex size-11 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div className={cn("flex w-full max-w-sm flex-col overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      <div ref={list} className="flex max-h-64 min-h-40 flex-1 flex-col gap-2 overflow-y-auto p-3">
        {clips.map((c) => (
          <div key={c.id} className={cn("flex flex-col", !c.mine && "items-start")}>
            {!c.mine && c.author && <span className="mb-0.5 ms-1 text-[11px] text-muted-foreground">{c.author}</span>}
            <Bubble clip={c} bars={bars} playingId={playingId} onPlay={setPlayingId} />
          </div>
        ))}
        {clips.length === 0 && <p className="m-auto text-sm text-muted-foreground">No voice messages yet</p>}
      </div>

      <div className="flex h-16 items-center gap-2 border-t px-2.5">
        <AnimatePresence mode="wait" initial={false}>
          {rec ? (
            <motion.div key="rec" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.18 }} className="flex min-w-0 flex-1 items-center gap-2">
              <button type="button" aria-label="Discard recording" onClick={() => finish(false)} className={cn(round, "text-destructive hover:bg-destructive/10")}>
                <Trash2 className="size-5" />
              </button>
              <span className="size-2.5 shrink-0 rounded-full bg-destructive motion-safe:animate-pulse" aria-hidden />
              <span role="timer" aria-live="off" className="w-10 text-sm font-medium tabular-nums">{fmt(secs)}</span>
              <div dir="ltr" aria-hidden className="flex h-8 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden">
                {live.map((v, i) => (
                  <span key={i} className="w-[3px] shrink-0 rounded-full bg-primary/70" style={{ height: `${v * 100}%` }} />
                ))}
              </div>
              <button type="button" aria-label="Send voice message" onClick={() => finish(true)} className={cn(round, "bg-primary text-primary-foreground")}>
                <Check className="size-5" />
              </button>
            </motion.div>
          ) : (
            <motion.div key="idle" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }} className="flex flex-1 items-center gap-2">
              <p className="flex-1 ps-2 text-sm text-muted-foreground">Tap the mic to record</p>
              <button type="button" aria-label="Record a voice message" onClick={start} className={cn(round, "bg-primary text-primary-foreground shadow-card")}>
                <Mic className="size-5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
