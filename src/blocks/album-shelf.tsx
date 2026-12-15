// Album shelf: a row of records leaning on each other, turned in perspective
// like sleeves in a crate. Hover (or tab to) one and it swings to face you
// and rises out of the row while the records after it slide aside to make
// room; press it to pick it. The caption below follows. Every cover is a real
// <button> with aria-pressed. The row starts at the inline start and the
// covers lean the other way in RTL.

import { useId, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type Album = { title: string; artist: string; year: number; hues: [string, string] };

export type AlbumShelfProps = {
  albums?: Album[];
  defaultSelected?: number;
  onSelect?: (index: number) => void;
  /** Visible width of each leaning record, in px. */
  overlap?: number;
  /** How far records lean away, in degrees. */
  tilt?: number;
  /** How far the hovered record rises, in px. */
  lift?: number;
  className?: string;
};

const DEFAULT_ALBUMS: Album[] = [
  { title: "Glasshouse", artist: "Ivy Calder", year: 2019, hues: ["var(--chart-2)", "var(--chart-1)"] },
  { title: "Slow Machines", artist: "North Atlas", year: 2021, hues: ["var(--chart-5)", "var(--chart-3)"] },
  { title: "Undertow", artist: "Mara Lind", year: 2018, hues: ["var(--chart-1)", "var(--chart-4)"] },
  { title: "Gold Hour", artist: "The Fennels", year: 2022, hues: ["var(--chart-3)", "var(--chart-5)"] },
  { title: "Static Bloom", artist: "Oren Vale", year: 2020, hues: ["var(--chart-4)", "var(--chart-2)"] },
  { title: "Quiet Rooms", artist: "Lou Hartley", year: 2023, hues: ["var(--chart-2)", "var(--chart-3)"] },
  { title: "Paper Moons", artist: "Sable & Rye", year: 2017, hues: ["var(--chart-1)", "var(--chart-2)"] },
];

const COVER = 88;

export function AlbumShelf({ albums = DEFAULT_ALBUMS, defaultSelected = 2, onSelect, overlap = 26, tilt = 38, lift = 14, className }: AlbumShelfProps) {
  const [hover, setHover] = useState<number | null>(null);
  const [selected, setSelected] = useState(defaultSelected);
  const active = hover ?? selected;
  const dotId = useId();

  const root = useRef<HTMLDivElement>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);

  const gap = COVER - overlap + 8; // room opened after the active record
  const width = COVER + (albums.length - 1) * overlap + gap;
  const album = albums[active];
  const sign = rtl ? -1 : 1;

  return (
    <div ref={root} className={cn("flex flex-col items-center gap-3", className)}>
      <div className="relative" style={{ width, height: COVER + lift + 6, perspective: 700 }} onPointerLeave={() => setHover(null)}>
        {albums.map((a, i) => {
          const isActive = i === active;
          const offset = i * overlap + (i > active ? gap : 0);
          return (
            <motion.button
              key={a.title}
              type="button"
              aria-pressed={i === selected}
              aria-label={`${a.title} by ${a.artist}, ${a.year}`}
              onPointerEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => {
                setSelected(i);
                onSelect?.(i);
              }}
              className="absolute bottom-0 rounded-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              style={{ width: COVER, height: COVER, insetInlineStart: 0, zIndex: isActive ? 50 : albums.length - Math.abs(i - active), transformStyle: "preserve-3d" }}
              initial={false}
              animate={{
                x: sign * offset,
                y: isActive ? -lift : 0,
                rotateY: isActive ? 0 : sign * (i < active ? tilt : -tilt),
                scale: isActive ? 1.04 : 0.94,
              }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
            >
              <span
                className="absolute inset-0 overflow-hidden rounded-md shadow-raised"
                style={{ background: `radial-gradient(circle at 70% 25%, ${a.hues[1]}, transparent 55%), linear-gradient(135deg, ${a.hues[0]}, color-mix(in oklch, ${a.hues[1]} 60%, var(--foreground)))` }}
              >
                <span className="absolute inset-[18%] rounded-full border-[6px] border-background/20" />
                <span className="absolute start-2 bottom-1.5 text-start text-[10px] font-bold uppercase leading-tight tracking-wide text-primary-foreground/90">{a.title}</span>
                {/* Shade on the receding side sells the lean. */}
                <motion.span className="absolute inset-0 bg-foreground" initial={false} animate={{ opacity: isActive ? 0 : 0.22 }} />
              </span>
              {i === selected && (
                <motion.span layoutId={dotId} className="absolute -bottom-2.5 start-1/2 size-1.5 -translate-x-1/2 rounded-full bg-primary rtl:translate-x-1/2" />
              )}
            </motion.button>
          );
        })}
      </div>

      <div className="h-9 text-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={active} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
            <div className="text-sm font-semibold">{album.title}</div>
            <div className="text-xs text-muted-foreground">
              {album.artist} · {album.year}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
