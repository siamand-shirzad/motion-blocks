// Music island: a now-playing live activity. Compact, the pill shows the
// album art on one side and a dancing equaliser on the other; press it and it
// swells into a mini player with the track, a scrubber you can drag, and
// previous / play / next controls. Skipping swaps the art with a little turn.
// The island is a button with aria-expanded (Escape collapses it); the
// scrubber is a real range input and the transport controls are buttons.

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Pause, Play, SkipBack, SkipForward } from "lucide-react";

import { cn } from "@/lib/cn";

export type Track = { title: string; artist: string; length: number; tone: string };

export type MusicIslandProps = {
  tracks?: Track[];
  defaultExpanded?: boolean;
  /** Bars in the equaliser. */
  bars?: number;
  /** Spring liveliness of the morph, 0 to 100. */
  bounce?: number;
  /** Corner radius of the expanded card in px. */
  corner?: number;
  className?: string;
};

const DEFAULT_TRACKS: Track[] = [
  { title: "Glass Harbour", artist: "Nora Vale", length: 214, tone: "var(--chart-4)" },
  { title: "Paper Satellites", artist: "The Low Hours", length: 187, tone: "var(--chart-2)" },
  { title: "Slow Signal", artist: "Ilse Marin", length: 241, tone: "var(--chart-3)" },
];

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Art({ tone, size, radius }: { tone: string; size: number; radius: number }) {
  return (
    <span
      aria-hidden
      className="block shrink-0"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: `radial-gradient(circle at 30% 30%, color-mix(in oklch, ${tone} 40%, var(--card)), ${tone} 55%, color-mix(in oklch, ${tone} 60%, var(--foreground)))`,
      }}
    />
  );
}

function Equaliser({ bars, playing, tone }: { bars: number; playing: boolean; tone: string }) {
  return (
    <span className="flex h-4 items-end gap-[2px]" aria-hidden>
      {Array.from({ length: bars }, (_, i) => (
        <motion.span
          key={i}
          className="h-full w-[3px] origin-bottom rounded-full"
          style={{ background: tone }}
          animate={playing ? { scaleY: [0.3, 1, 0.5, 0.85, 0.3] } : { scaleY: 0.25 }}
          transition={playing ? { duration: 0.9 + (i % 3) * 0.25, repeat: Infinity, ease: "easeInOut", delay: i * 0.08 } : { duration: 0.3 }}
        />
      ))}
    </span>
  );
}

export function MusicIsland({ tracks = DEFAULT_TRACKS, defaultExpanded = false, bars = 4, bounce = 35, corner = 36, className }: MusicIslandProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [index, setIndex] = useState(0);
  const [time, setTime] = useState(48);
  const [playing, setPlaying] = useState(true);
  const [dir, setDir] = useState(1);
  const track = tracks[index];

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setTime((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [playing]);
  // At the end of a track, move on to the next.
  useEffect(() => {
    if (time >= track.length) skip(1);
  }, [time, track.length]);

  function skip(step: number) {
    setDir(step);
    setIndex((i) => (i + step + tracks.length) % tracks.length);
    setTime(0);
  }

  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.45 };
  const fade = {
    initial: { opacity: 0, scale: 0.92, filter: "blur(6px)" },
    animate: { opacity: 1, scale: 1, filter: "blur(0px)", transition: { ...spring, delay: 0.05 } },
    exit: { opacity: 0, scale: 0.92, filter: "blur(6px)", transition: { duration: 0.14 } },
  };
  const ctl = "pointer-events-auto relative z-10 flex size-10 items-center justify-center rounded-full transition-colors hover:bg-background/10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60";

  return (
    <motion.div
      initial={false}
      animate={expanded ? { width: 312, height: 152, borderRadius: corner } : { width: 188, height: 36, borderRadius: 18 }}
      transition={spring}
      onKeyDown={(e) => e.key === "Escape" && setExpanded(false)}
      className={cn("relative overflow-hidden bg-foreground text-background shadow-raised", className)}
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={`Now playing ${track.title} by ${track.artist}. ${expanded ? "Collapse" : "Expand"}`}
        onClick={() => setExpanded((x) => !x)}
        className="absolute inset-0 rounded-[inherit] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/60"
      />
      <AnimatePresence initial={false}>
        {!expanded ? (
          <motion.div key="c" {...fade} className="pointer-events-none absolute inset-0 flex items-center justify-between px-2">
            <Art tone={track.tone} size={24} radius={7} />
            <Equaliser bars={bars} playing={playing} tone={track.tone} />
          </motion.div>
        ) : (
          <motion.div key="e" {...fade} className="pointer-events-none absolute inset-0 flex flex-col gap-2 px-5 pb-2 pt-4">
            <div className="flex items-center gap-3">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={index}
                  initial={{ opacity: 0, rotate: dir * 20, scale: 0.8 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: dir * -20, scale: 0.8 }}
                  transition={spring}
                >
                  <Art tone={track.tone} size={48} radius={12} />
                </motion.span>
              </AnimatePresence>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold">{track.title}</span>
                <span className="truncate text-xs text-background/60">{track.artist}</span>
              </span>
              <Equaliser bars={bars} playing={playing} tone={track.tone} />
            </div>
            <div dir="ltr" className="flex items-center gap-2 text-[10px] tabular-nums text-background/60">
              <span className="w-7">{fmt(time)}</span>
              <span className="relative flex h-5 flex-1 items-center">
                <input
                  type="range"
                  aria-label="Seek"
                  aria-valuetext={`${fmt(time)} of ${fmt(track.length)}`}
                  min={0}
                  max={track.length}
                  value={time}
                  onChange={(e) => setTime(Number(e.target.value))}
                  className="peer pointer-events-auto absolute inset-0 z-10 size-full cursor-pointer opacity-0"
                />
                <span className="absolute inset-x-0 h-1 rounded-full bg-background/20" />
                <span className="absolute left-0 h-1 rounded-full bg-background" style={{ width: `${(time / track.length) * 100}%` }} />
                <span
                  className="absolute size-3 rounded-full bg-background shadow-card peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/60"
                  style={{ left: `calc(${(time / track.length) * 100}% - 6px)` }}
                />
              </span>
              <span className="w-8 text-end">-{fmt(track.length - time)}</span>
            </div>
            <div className="flex items-center justify-center gap-4">
              <button type="button" aria-label="Previous track" onClick={() => skip(-1)} className={ctl}>
                <SkipBack className="size-5 fill-current" />
              </button>
              <button type="button" aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying((p) => !p)} className={ctl}>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={String(playing)} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.15 }}>
                    {playing ? <Pause className="size-6 fill-current" /> : <Play className="size-6 fill-current" />}
                  </motion.span>
                </AnimatePresence>
              </button>
              <button type="button" aria-label="Next track" onClick={() => skip(1)} className={ctl}>
                <SkipForward className="size-5 fill-current" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
