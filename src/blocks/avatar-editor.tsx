// Avatar editor: pick a photo, then frame it in a circular crop. Drag the image
// to position it (it can never leave a gap inside the circle), zoom with the
// slider, the mouse wheel, a pinch-free +/- pair or the keyboard, and press
// "Apply" to render the cropped circle to a canvas and get a PNG data URL back.
// Drop a file on the stage or use "Upload photo"; two built-in sample pictures
// are drawn with SVG so the editor works with no files at all.
//
// Accessibility: the crop stage is a focusable group: arrow keys nudge the image,
// + / - zoom. The slider is a real <input type="range"> with a label. Reduced
// motion removes the settle spring after a drag.

import { useCallback, useEffect, useRef, useState, type DragEvent, type PointerEvent as RPointerEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, ImagePlus, Minus, Plus, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";

export type AvatarEditorProps = {
  /** Stage side length in px. */
  size?: number;
  /** Largest zoom factor, relative to "cover". */
  maxZoom?: number;
  /** Side of the exported PNG in px. */
  exportSize?: number;
  /** Called with a PNG data URL when "Apply" is pressed. */
  onApply?: (dataUrl: string) => void;
  className?: string;
};

type Pt = { x: number; y: number };
type Img = { src: string; w: number; h: number; name: string };

const svg = (a: string, b: string, c: string, shape: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="640" height="480" fill="url(#g)"/>${shape.replaceAll("C", c)}</svg>`,
  )}`;

const SAMPLES = [
  { name: "Sunrise", src: svg("#ffb88c", "#6a5acd", "#fff6e5", `<circle cx="320" cy="250" r="150" fill="C" opacity=".9"/><path d="M0 380 Q160 300 320 380 T640 360 V480 H0Z" fill="#2b2257" opacity=".75"/>`) },
  { name: "Ridge", src: svg("#a8e6cf", "#2f6f8f", "#ffffff", `<path d="M0 420 L170 210 L260 320 L400 130 L640 420Z" fill="#0d3b4f" opacity=".7"/><circle cx="480" cy="110" r="42" fill="C" opacity=".9"/>`) },
];

export function AvatarEditor({ size = 240, maxZoom = 3, exportSize = 256, onApply, className }: AvatarEditorProps) {
  const reduce = useReducedMotion();
  const pad = Math.round(size * 0.07);
  const D = size - pad * 2;

  const [img, setImg] = useState<Img | null>(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState<Pt>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [sample, setSample] = useState(0);
  const urls = useRef<string[]>([]);
  const drag = useRef<{ id: number; start: Pt; origin: Pt } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const scale = img ? (D / Math.min(img.w, img.h)) * zoom : 1;
  const clamp = useCallback(
    (p: Pt, s = scale, im = img): Pt => {
      if (!im) return p;
      const mx = Math.max(0, (im.w * s - D) / 2);
      const my = Math.max(0, (im.h * s - D) / 2);
      return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
    },
    [D, img, scale],
  );

  const load = useCallback((src: string, name: string) => {
    const el = new Image();
    el.onload = () => {
      setImg({ src, w: el.naturalWidth, h: el.naturalHeight, name });
      setZoom(1);
      setOff({ x: 0, y: 0 });
      setResult(null);
    };
    el.src = src;
  }, []);

  useEffect(() => {
    load(SAMPLES[0].src, SAMPLES[0].name);
    const list = urls.current;
    return () => list.forEach((u) => URL.revokeObjectURL(u));
  }, [load]);

  const openFile = (f?: File) => {
    if (!f || !f.type.startsWith("image/")) return;
    const url = URL.createObjectURL(f);
    urls.current.push(url);
    load(url, f.name);
  };

  const setZoomClamped = (z: number) => {
    const next = Math.min(maxZoom, Math.max(1, z));
    if (!img) return;
    const s = (D / Math.min(img.w, img.h)) * next;
    setZoom(next);
    setOff((o) => clamp(o, s));
  };

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (!img) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, start: { x: e.clientX, y: e.clientY }, origin: off };
    setDragging(true);
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    setOff(clamp({ x: d.origin.x + e.clientX - d.start.x, y: d.origin.y + e.clientY - d.start.y }));
  };
  const onUp = () => {
    drag.current = null;
    setDragging(false);
  };

  const apply = () => {
    if (!img) return;
    const el = new Image();
    el.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = exportSize;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      const k = exportSize / D;
      ctx.beginPath();
      ctx.arc(exportSize / 2, exportSize / 2, exportSize / 2, 0, Math.PI * 2);
      ctx.clip();
      const w = img.w * scale * k;
      const h = img.h * scale * k;
      ctx.drawImage(el, exportSize / 2 + off.x * k - w / 2, exportSize / 2 + off.y * k - h / 2, w, h);
      const url = c.toDataURL("image/png");
      setResult(url);
      onApply?.(url);
    };
    el.src = img.src;
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    openFile(e.dataTransfer.files[0]);
  };

  const btn = "flex size-10 items-center justify-center rounded-full border bg-card text-foreground transition-[background-color,transform] hover:bg-muted active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40";

  return (
    <div className={cn("inline-flex flex-col items-center gap-3 rounded-2xl border bg-card p-4 shadow-card", className)} style={{ width: size + 32 }}>
      <div
        role="group"
        aria-label="Crop area. Arrow keys move the photo, plus and minus zoom."
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        onWheel={(e) => setZoomClamped(zoom - e.deltaY * 0.0015)}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 20 : 6;
          const k: Record<string, Pt> = { ArrowLeft: { x: step, y: 0 }, ArrowRight: { x: -step, y: 0 }, ArrowUp: { x: 0, y: step }, ArrowDown: { x: 0, y: -step } };
          if (e.key in k) (e.preventDefault(), setOff((o) => clamp({ x: o.x + k[e.key].x, y: o.y + k[e.key].y })));
          else if (e.key === "+" || e.key === "=") setZoomClamped(zoom + 0.15);
          else if (e.key === "-") setZoomClamped(zoom - 0.15);
        }}
        className={cn(
          "relative touch-none select-none overflow-hidden rounded-xl bg-foreground/90 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          dragging ? "cursor-grabbing" : "cursor-grab",
          over && "ring-2 ring-primary",
        )}
        style={{ width: size, height: size }}
      >
        {img && (
          <motion.img
            src={img.src}
            alt=""
            draggable={false}
            className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
            style={{ width: img.w, height: img.h, marginLeft: -img.w / 2, marginTop: -img.h / 2 }}
            animate={{ x: off.x, y: off.y, scale }}
            transition={dragging || reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 40 }}
          />
        )}
        {/* The scrim is a huge shadow cast by the circle, so the hole is the crop. */}
        <div className="pointer-events-none absolute rounded-full border border-white/70 shadow-[0_0_0_999px_oklch(0_0_0/0.55)]" style={{ inset: pad }} />
        <div className="pointer-events-none absolute rounded-full opacity-30" style={{ inset: pad, backgroundImage: "linear-gradient(to right, transparent 33%, white 33% calc(33% + 1px), transparent calc(33% + 1px) 66%, white 66% calc(66% + 1px), transparent calc(66% + 1px)), linear-gradient(to bottom, transparent 33%, white 33% calc(33% + 1px), transparent calc(33% + 1px) 66%, white 66% calc(66% + 1px), transparent calc(66% + 1px))" }} />
        {over && <div className="absolute inset-0 flex items-center justify-center bg-primary/30 text-sm font-medium text-primary-foreground">Drop to use this photo</div>}
      </div>

      <div className="flex w-full items-center gap-2">
        <button type="button" aria-label="Zoom out" className={btn} onClick={() => setZoomClamped(zoom - 0.25)} disabled={zoom <= 1}><Minus className="size-4" /></button>
        <input
          type="range"
          aria-label="Zoom"
          min={1}
          max={maxZoom}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoomClamped(Number(e.target.value))}
          className="h-10 min-w-0 flex-1 accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 rounded-full"
        />
        <button type="button" aria-label="Zoom in" className={btn} onClick={() => setZoomClamped(zoom + 0.25)} disabled={zoom >= maxZoom}><Plus className="size-4" /></button>
      </div>

      <div className="flex w-full items-center gap-2">
        <input ref={file} type="file" accept="image/*" className="sr-only" onChange={(e) => openFile(e.target.files?.[0])} />
        <button type="button" onClick={() => file.current?.click()} className="inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <ImagePlus className="size-4" /> Upload
        </button>
        <button
          type="button"
          aria-label="Try the next sample picture"
          onClick={() => {
            const n = (sample + 1) % SAMPLES.length;
            setSample(n);
            load(SAMPLES[n].src, SAMPLES[n].name);
          }}
          className={btn}
        >
          <RotateCcw className="size-4" />
        </button>
        <button type="button" onClick={apply} className="ms-auto inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <Check className="size-4" /> Apply
        </button>
      </div>

      {result && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex w-full items-center gap-3 rounded-xl bg-muted/60 p-2">
          {[56, 36, 24].map((s) => (
            <img key={s} src={result} alt={s === 56 ? "Cropped avatar preview" : ""} width={s} height={s} className="rounded-full" />
          ))}
          <p className="text-xs text-muted-foreground">Saved as a {exportSize}px PNG</p>
        </motion.div>
      )}
    </div>
  );
}
