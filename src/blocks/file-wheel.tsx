// File wheel: a drum picker for files. Drag the wheel up or down (or scroll
// it) and the rows roll around a cylinder; flick it and it spins on, slowing
// to rest with one file centred in the lens. The centred file's details slide
// in beside the wheel. Pressing a row rolls it to the centre. Keyboard: the
// wheel is a listbox with aria-activedescendant; ↑ / ↓ step, Page Up / Page
// Down jump five, Home / End go to the ends. Vertical, so the same in RTL.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { File, FileArchive, FileCode, FileImage, FileMusic, FileSpreadsheet, FileText, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type WheelFile = { id: string; name: string; kind: "doc" | "image" | "code" | "sheet" | "archive" | "audio" | "other"; size: string; modified: string };

export type FileWheelProps = {
  files?: WheelFile[];
  defaultIndex?: number;
  onChange?: (file: WheelFile) => void;
  /** Angle between rows on the drum, in degrees. Larger is a tighter curve. */
  curvature?: number;
  /** How far a flick carries the wheel, 0 to 100. */
  momentum?: number;
  /** How lively the wheel settles, 0 to 100. */
  bounce?: number;
  label?: string;
  className?: string;
};

const KINDS: Record<WheelFile["kind"], { icon: LucideIcon; tone: string }> = {
  doc: { icon: FileText, tone: "var(--chart-1)" },
  image: { icon: FileImage, tone: "var(--chart-4)" },
  code: { icon: FileCode, tone: "var(--chart-2)" },
  sheet: { icon: FileSpreadsheet, tone: "var(--success)" },
  archive: { icon: FileArchive, tone: "var(--chart-3)" },
  audio: { icon: FileMusic, tone: "var(--chart-5)" },
  other: { icon: File, tone: "var(--muted-foreground)" },
};

const DEFAULT_FILES: WheelFile[] = [
  { id: "1", name: "Q3 report.pdf", kind: "doc", size: "2.4 MB", modified: "Today" },
  { id: "2", name: "hero-shot.png", kind: "image", size: "5.1 MB", modified: "Yesterday" },
  { id: "3", name: "budget-2027.xlsx", kind: "sheet", size: "640 KB", modified: "Mon" },
  { id: "4", name: "checkout.tsx", kind: "code", size: "18 KB", modified: "Mon" },
  { id: "5", name: "brand-kit.zip", kind: "archive", size: "48 MB", modified: "Sep 12" },
  { id: "6", name: "Meeting notes.docx", kind: "doc", size: "92 KB", modified: "Sep 10" },
  { id: "7", name: "podcast-ep12.mp3", kind: "audio", size: "36 MB", modified: "Sep 8" },
  { id: "8", name: "logo-final-v3.svg", kind: "image", size: "24 KB", modified: "Sep 3" },
  { id: "9", name: "api-schema.json", kind: "code", size: "11 KB", modified: "Aug 29" },
];

const ROW = 34;

function WheelRow({ file, i, pos, curvature, id, selected, onPick }: { file: WheelFile; i: number; pos: MotionValue<number>; curvature: number; id: string; selected: boolean; onPick: () => void }) {
  const radius = ROW / ((curvature * Math.PI) / 180);
  const angle = useTransform(pos, (p) => Math.max(-90, Math.min(90, (i - p) * curvature)));
  const y = useTransform(angle, (a) => Math.sin((a * Math.PI) / 180) * radius);
  const rotateX = useTransform(angle, (a) => -a);
  const opacity = useTransform(angle, (a) => Math.max(0, Math.cos((a * Math.PI) / 180) ** 2));
  // Rows rolled far round the drum are nearly invisible: don't let them take clicks.
  const pointerEvents = useTransform(angle, (a) => (Math.abs(a) > 70 ? "none" : "auto"));
  const { icon: Icon, tone } = KINDS[file.kind];
  return (
    <motion.div
      id={id}
      role="option"
      aria-selected={selected}
      onClick={onPick}
      style={{ y, rotateX, opacity, pointerEvents, height: ROW, marginTop: -ROW / 2 }}
      className="absolute inset-x-0 top-1/2 flex cursor-pointer items-center gap-2 px-3 backface-hidden"
    >
      <Icon className="size-4 shrink-0" style={{ color: tone }} aria-hidden />
      <span className={cn("truncate text-sm", selected ? "font-semibold" : "text-muted-foreground")}>{file.name}</span>
    </motion.div>
  );
}

export function FileWheel({ files = DEFAULT_FILES, defaultIndex = 2, onChange, curvature = 20, momentum = 50, bounce = 25, label = "Recent files", className }: FileWheelProps) {
  const n = files.length;
  const pos = useMotionValue(defaultIndex);
  const [index, setIndex] = useState(defaultIndex);
  const start = useRef(0);
  const moved = useRef(false);
  const wheel = useRef<HTMLDivElement>(null);
  const uid = useId();
  const live = useRef({ index, onChange });
  live.current = { index, onChange };

  const clamp = (v: number) => Math.max(0, Math.min(n - 1, v));
  const settle = (target: number, velocity = 0) => {
    const i = clamp(Math.round(target));
    if (i !== live.current.index) live.current.onChange?.(files[i]);
    live.current.index = i;
    setIndex(i);
    animate(pos, i, { type: "spring", stiffness: 260, damping: Math.max(14, 34 - bounce * 0.2), velocity });
  };

  const settleRef = useRef(settle);
  settleRef.current = settle;
  // Mouse wheel / trackpad: one row per notch, without scrolling the page.
  useEffect(() => {
    const el = wheel.current;
    if (!el) return;
    let acc = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      acc += e.deltaY;
      if (Math.abs(acc) >= 30) {
        settleRef.current(live.current.index + Math.sign(acc));
        acc = 0;
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // The handler reads the latest settle through a ref.
  }, []);

  const file = files[index];
  const kind = file ? KINDS[file.kind] : KINDS.other;

  return (
    <div className={cn("flex w-80 items-center gap-3", className)}>
      <motion.div
        ref={wheel}
        role="listbox"
        aria-label={label}
        tabIndex={0}
        aria-activedescendant={`${uid}-${index}`}
        onKeyDown={(e) => {
          const map: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 };
          if (e.key in map) settle(index + map[e.key]);
          else if (e.key === "Home") settle(0);
          else if (e.key === "End") settle(n - 1);
          else return;
          e.preventDefault();
        }}
        onPanStart={() => {
          pos.stop();
          start.current = pos.get();
          moved.current = true;
        }}
        onPan={(_, info) => {
          const raw = start.current - info.offset.y / ROW;
          // Rubber-band past the ends.
          const over = raw < 0 ? raw : raw > n - 1 ? raw - (n - 1) : 0;
          pos.set(raw - over * 0.7);
        }}
        onPanEnd={(_, info) => {
          const v = -info.velocity.y / ROW;
          settle(pos.get() + v * (momentum / 100) * 0.4, v);
          window.setTimeout(() => (moved.current = false), 0);
        }}
        className="relative h-48 w-44 shrink-0 cursor-grab touch-none select-none overflow-hidden rounded-2xl border bg-card shadow-card active:cursor-grabbing focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        style={{ perspective: 520 }}
      >
        {/* The lens: a band marking the chosen row. */}
        <div className="pointer-events-none absolute inset-x-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-muted" style={{ height: ROW }} aria-hidden />
        <div className="absolute inset-0" style={{ transformStyle: "preserve-3d" }}>
          {files.map((f, i) => (
            <WheelRow key={f.id} file={f} i={i} pos={pos} curvature={curvature} id={`${uid}-${i}`} selected={i === index} onPick={() => !moved.current && settle(i)} />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-linear-to-b from-card to-transparent" aria-hidden />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-card to-transparent" aria-hidden />
      </motion.div>
      <div className="relative min-w-0 flex-1" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          {file && (
            <motion.div
              key={file.id}
              initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -12, filter: "blur(4px)" }}
              transition={{ type: "spring", stiffness: 400, damping: 32 }}
              className="flex flex-col gap-2"
            >
              <span className="flex size-11 items-center justify-center rounded-xl" style={{ background: `color-mix(in oklch, ${kind.tone} 16%, transparent)`, color: kind.tone }}>
                <kind.icon className="size-5" aria-hidden />
              </span>
              <span className="break-words text-sm font-semibold leading-tight">{file.name}</span>
              <span className="text-xs text-muted-foreground">
                {file.size} · {file.modified}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
