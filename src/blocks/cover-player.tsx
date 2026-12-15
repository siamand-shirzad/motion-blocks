// Cover player: a now-playing card where the album cover is the instrument.
// Paused, the cover sits back small and flat; press play (or the cover
// itself) and it swells forward with a soft shadow, the way a music app's
// artwork breathes with playback. Skipping slides the next cover in from the
// direction you went (mirrored in RTL). Covers are drawn with gradients. All
// controls are real <button>s; the progress bar is a labelled slider that
// takes arrow keys. Playback is simulated with a timer.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Pause, Play, SkipBack, SkipForward } from "lucide-react";

import { cn } from "@/lib/cn";

export type CoverTrack = { title: string; artist: string; seconds: number; hues: [string, string] };

export type CoverPlayerProps = {
  tracks?: CoverTrack[];
  /** Size of the paused cover relative to playing, 50 to 100 (%). */
  pausedScale?: number;
  /** Corner radius of the cover in px. */
  corner?: number;
  /** How lively the cover swells, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const DEFAULT_TRACKS: CoverTrack[] = [
  { title: "Paper Lanterns", artist: "Ola Wren", seconds: 214, hues: ["var(--chart-3)", "var(--chart-5)"] },
  { title: "Low Tide", artist: "The Marlows", seconds: 187, hues: ["var(--chart-2)", "var(--chart-1)"] },
  { title: "Velvet Static", artist: "June Okafor", seconds: 241, hues: ["var(--chart-4)", "var(--chart-1)"] },
];

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function CoverPlayer({ tracks = DEFAULT_TRACKS, pausedScale = 78, corner = 18, bounce = 40, className }: CoverPlayerProps) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const track = tracks[index % tracks.length];

  const root = useRef<HTMLDivElement>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);

  const go = (step: number) => {
    // "Previous" restarts the song when you are a few seconds in, like every player.
    if (step < 0 && time > 3) return setTime(0);
    setDir(step);
    setIndex((i) => (i + step + tracks.length) % tracks.length);
    setTime(0);
  };

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setTime((t) => t + 0.25), 250);
    return () => window.clearInterval(id);
  }, [playing]);
  // At the end of a song, roll on to the next one.
  useEffect(() => {
    if (time < track.seconds) return;
    setDir(1);
    setIndex((i) => (i + 1) % tracks.length);
    setTime(0);
  }, [time, track.seconds, tracks.length]);

  const spring = { type: "spring" as const, stiffness: 260, damping: 26 - bounce * 0.15 };
  const shift = (rtl ? -1 : 1) * 40;
  const pct = (time / track.seconds) * 100;
  const control = "flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div ref={root} className={cn("flex w-[19rem] items-center gap-4 rounded-3xl border bg-card p-4 shadow-card", className)}>
      <button
        type="button"
        aria-label={playing ? "Pause" : "Play"}
        onClick={() => setPlaying((p) => !p)}
        className="relative size-28 shrink-0 focus-visible:outline-none [&:focus-visible>div]:ring-[3px] [&:focus-visible>div]:ring-ring/50"
      >
        <motion.div
          className="relative size-full overflow-hidden"
          style={{ borderRadius: corner }}
          initial={false}
          animate={{
            scale: playing ? 1 : pausedScale / 100,
            boxShadow: playing ? "0 22px 40px -16px oklch(0 0 0 / 0.45)" : "0 4px 10px -6px oklch(0 0 0 / 0.2)",
          }}
          transition={spring}
        >
          <AnimatePresence initial={false} custom={dir}>
            <motion.div
              key={index}
              custom={dir}
              className="absolute inset-0"
              style={{ background: `radial-gradient(circle at 30% 25%, ${track.hues[0]}, transparent 60%), linear-gradient(160deg, ${track.hues[0]}, ${track.hues[1]})` }}
              variants={{
                enter: (d: number) => ({ x: d * shift, opacity: 0, scale: 0.9 }),
                center: { x: 0, opacity: 1, scale: 1 },
                exit: (d: number) => ({ x: -d * shift, opacity: 0, scale: 0.9 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={spring}
            >
              <div className="absolute inset-[22%] rounded-full border-[7px] border-background/25" />
              <div className="absolute bottom-3 start-3 text-start text-xs font-semibold tracking-wide text-primary-foreground/90">{track.artist.toUpperCase()}</div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <div className="relative w-full text-start">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={index} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            <div className="truncate text-sm font-semibold">{track.title}</div>
            <div className="truncate text-xs text-muted-foreground">{track.artist}</div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="w-full">
        <div
          role="slider"
          tabIndex={0}
          aria-label="Playback position"
          aria-valuemin={0}
          aria-valuemax={Math.round(track.seconds)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={`${fmt(time)} of ${fmt(track.seconds)}`}
          dir="ltr"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") setTime((t) => Math.min(track.seconds - 1, t + 5));
            if (e.key === "ArrowLeft") setTime((t) => Math.max(0, t - 5));
          }}
          onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setTime(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * track.seconds);
          }}
          className="group flex h-5 cursor-pointer items-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <div className="relative h-1 w-full overflow-hidden rounded-full bg-muted transition-[height] group-hover:h-1.5">
            <div className="absolute inset-y-0 left-0 rounded-full bg-foreground" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div dir="ltr" className="flex justify-between text-[11px] tabular-nums text-muted-foreground">
          <span>{fmt(time)}</span>
          <span>−{fmt(track.seconds - time)}</span>
        </div>
      </div>

      <div className="-mx-1 flex items-center justify-between">
        <motion.button type="button" aria-label="Previous track" whileTap={{ scale: 0.85 }} onClick={() => go(-1)} className={control}>
          <SkipBack className="size-5 fill-current rtl:-scale-x-100" />
        </motion.button>
        <motion.button
          type="button"
          aria-label={playing ? "Pause" : "Play"}
          aria-pressed={playing}
          whileTap={{ scale: 0.88 }}
          onClick={() => setPlaying((p) => !p)}
          className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 translate-x-px fill-current" />}
        </motion.button>
        <motion.button type="button" aria-label="Next track" whileTap={{ scale: 0.85 }} onClick={() => go(1)} className={control}>
          <SkipForward className="size-5 fill-current rtl:-scale-x-100" />
        </motion.button>
      </div>
      </div>
    </div>
  );
}
