// Image gen: the "generate" moment of an AI image tool. Type a prompt and
// press Generate: the canvas starts as coloured noise in big blocks and, step
// by step, the blocks shrink and the noise settles into the picture, the way
// a diffusion model denoises. The picture is drawn procedurally from the
// prompt (a seeded field of soft colour blobs in the theme's chart colours),
// so the same prompt always gives the same image. The button reports its
// progress and is a real <button>; the canvas has an aria-label. Under reduced
// motion the finished image appears at once. Sized with devicePixelRatio.

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { LoaderCircle, Shuffle, WandSparkles } from "lucide-react";

import { cn } from "@/lib/cn";

export type ImageGenProps = {
  defaultPrompt?: string;
  /** Denoising steps; more steps take longer. */
  steps?: number;
  /** How noisy the first steps are, 0 to 100. */
  grain?: number;
  /** Start in big pixel blocks that shrink as it resolves. */
  pixelate?: boolean;
  /** Corner radius of the canvas in px. */
  corner?: number;
  className?: string;
};

const RES = 72;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a ^= a << 13;
    a ^= a >>> 17;
    a ^= a << 5;
    return ((a >>> 0) % 100000) / 100000;
  };
}

/** Resolve CSS colour variables (oklch) to RGB by painting them on a 1×1 canvas. */
function readColors(el: Element, names: string[]) {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const g = c.getContext("2d", { willReadFrequently: true });
  const style = getComputedStyle(el);
  return names.map((n) => {
    if (!g) return [128, 128, 128];
    g.clearRect(0, 0, 1, 1);
    g.fillStyle = style.getPropertyValue(n).trim() || "#888";
    g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2]];
  });
}

/** The finished picture: a background wash plus seeded soft blobs. */
function renderTarget(seed: number, palette: number[][]) {
  const r = rng(seed);
  const [bg, ...cols] = palette;
  const blobs = Array.from({ length: 6 }, () => ({ x: r(), y: r(), s: 0.12 + r() * 0.25, c: cols[Math.floor(r() * cols.length)] }));
  const out = new Float32Array(RES * RES * 3);
  for (let y = 0; y < RES; y++)
    for (let x = 0; x < RES; x++) {
      const u = x / RES;
      const v = y / RES;
      let R = bg[0] * (1 - v * 0.3);
      let G = bg[1] * (1 - v * 0.3);
      let B = bg[2] * (1 - v * 0.3);
      for (const b of blobs) {
        const d = ((u - b.x) ** 2 + (v - b.y) ** 2) / (b.s * b.s);
        const w = Math.exp(-d * 1.6) * 0.85;
        R += (b.c[0] - R) * w;
        G += (b.c[1] - G) * w;
        B += (b.c[2] - B) * w;
      }
      const i = (y * RES + x) * 3;
      out[i] = R;
      out[i + 1] = G;
      out[i + 2] = B;
    }
  return out;
}

export function ImageGen({ defaultPrompt = "Misty lagoon at dawn, pastel", steps = 28, grain = 70, pixelate = true, corner = 14, className }: ImageGenProps) {
  const [prompt, setPrompt] = useState(defaultPrompt);
  const [variant, setVariant] = useState(0);
  const [progress, setProgress] = useState<number | null>(null); // null = idle
  const [hasImage, setHasImage] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const generate = (v = variant) => {
    const cv = canvas.current;
    if (!cv) return;
    cancelAnimationFrame(frame.current);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = cv.clientWidth;
    cv.width = Math.round(size * dpr);
    cv.height = Math.round(size * dpr);
    const g = cv.getContext("2d");
    if (!g) return;

    const palette = readColors(cv, ["--background", "--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"]);
    const target = renderTarget(hash(`${prompt.trim().toLowerCase()}#${v}`), palette);
    const noiseRng = rng(hash(prompt) ^ (v + 7));
    const noise = Float32Array.from({ length: RES * RES * 3 }, () => noiseRng() * 255);

    const small = document.createElement("canvas");
    small.width = small.height = RES;
    const sg = small.getContext("2d");
    const tiny = document.createElement("canvas");
    const tg = tiny.getContext("2d");
    if (!sg || !tg) return;
    const img = sg.createImageData(RES, RES);

    const draw = (p: number) => {
      // Noise fades out on an ease-in curve; detail sharpens as blocks shrink.
      const keep = (1 - p) ** 1.6 * (0.4 + (grain / 100) * 0.6);
      for (let i = 0, j = 0; i < RES * RES * 3; i += 3, j += 4) {
        img.data[j] = target[i] + (noise[i] - target[i]) * keep;
        img.data[j + 1] = target[i + 1] + (noise[i + 1] - target[i + 1]) * keep;
        img.data[j + 2] = target[i + 2] + (noise[i + 2] - target[i + 2]) * keep;
        img.data[j + 3] = 255;
      }
      sg.putImageData(img, 0, 0);
      const block = pixelate ? Math.max(1, Math.round(12 * (1 - p) ** 1.5)) : 1;
      const n = Math.ceil(RES / block);
      tiny.width = tiny.height = n;
      tg.imageSmoothingEnabled = true;
      tg.drawImage(small, 0, 0, n, n);
      g.imageSmoothingEnabled = block <= 1;
      g.drawImage(block > 1 ? tiny : small, 0, 0, cv.width, cv.height);
    };

    setHasImage(true);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(1);
      setProgress(null);
      return;
    }
    const total = steps * 70; // ms
    const t0 = performance.now();
    let lastStep = -1;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / total);
      const step = Math.floor(p * steps);
      if (step !== lastStep || p === 1) {
        lastStep = step;
        draw(p === 1 ? 1 : step / steps);
        setProgress(p);
      }
      if (p < 1) frame.current = requestAnimationFrame(tick);
      else setProgress(null);
    };
    setProgress(0);
    frame.current = requestAnimationFrame(tick);
  };

  const busy = progress !== null;

  return (
    <div className={cn("flex w-[19.5rem] gap-3 rounded-2xl border bg-card p-3 shadow-card", className)}>
      <div className="relative size-[140px] shrink-0 overflow-hidden bg-muted" style={{ borderRadius: corner }}>
        <canvas ref={canvas} role="img" aria-label={hasImage ? `Generated image: ${prompt}` : "No image yet"} className="size-full" />
        {!hasImage && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-muted-foreground">
            <WandSparkles className="size-5" />
            <span className="text-[11px]">Your image</span>
          </div>
        )}
        {busy && (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: "linear-gradient(100deg, transparent 30%, oklch(1 0 0 / 0.25) 50%, transparent 70%)", backgroundSize: "250% 100%" }}
            animate={{ backgroundPositionX: ["120%", "-20%"] }}
            transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
          />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <label className="flex flex-1 flex-col gap-1 text-start">
          <span className="text-[11px] font-medium text-muted-foreground">Prompt</span>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            className="w-full flex-1 resize-none rounded-lg border bg-background px-2 py-1.5 text-[13px] leading-snug focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
        </label>
        <div className="flex gap-1.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={busy || !prompt.trim()}
            onClick={() => generate()}
            className="relative flex h-10 flex-1 items-center justify-center gap-1.5 overflow-hidden rounded-lg bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-80 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {busy && <span aria-hidden className="absolute inset-y-0 start-0 bg-primary-foreground/20" style={{ width: `${(progress ?? 0) * 100}%` }} />}
            <span className="relative flex items-center gap-1.5" aria-live="polite">
              {busy ? <LoaderCircle className="size-4 motion-safe:animate-spin" /> : <WandSparkles className="size-4" />}
              {busy ? <span className="tabular-nums">{Math.round((progress ?? 0) * 100)}%</span> : hasImage ? "Again" : "Generate"}
            </span>
          </motion.button>
          <motion.button
            type="button"
            aria-label="New variation"
            whileTap={{ scale: 0.9, rotate: -20 }}
            disabled={busy || !hasImage}
            onClick={() => {
              setVariant(variant + 1);
              generate(variant + 1);
            }}
            className="flex size-10 items-center justify-center rounded-lg border bg-card transition-colors hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Shuffle className="size-4" />
          </motion.button>
        </div>
      </div>
    </div>
  );
}
