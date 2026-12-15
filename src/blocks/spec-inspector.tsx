// Spec inspector: a product drawing with a magnifying lens you drag over it.
// Near a part the lens is pulled in magnetically and the spec sheet beside
// it swaps to that part's figures; let go and the lens settles onto the
// part with a spring. Inside the lens the drawing is magnified. From the
// keyboard the lens is a slider over the parts: arrow keys step to the
// next or previous part, Home/End to the first or last, and the value text
// names the part. The drawing keeps its own layout in RTL (it is a picture);
// the card around it follows the page direction.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { Crosshair } from "lucide-react";

import { cn } from "@/lib/cn";

export type SpecPart = { id: string; name: string; x: number; y: number; specs: [string, string][] };

export type SpecInspectorProps = {
  parts?: SpecPart[];
  title?: string;
  /** How strongly a nearby part pulls the lens, 0–100. */
  magnet?: number;
  /** Magnification inside the lens. */
  zoom?: number;
  /** Lens diameter in px. */
  lensSize?: number;
  className?: string;
};

// The drawing is 140 × 200 units, drawn at 1 unit = 1 px.
const W = 140;
const H = 200;
const MAGNET_RANGE = 34;

const DEFAULT_PARTS: SpecPart[] = [
  { id: "tweeter", name: "Tweeter", x: 70, y: 48, specs: [["Driver", "1″ silk dome"], ["Crossover", "2.2 kHz"], ["Dispersion", "120° × 90°"]] },
  { id: "woofer", name: "Woofer", x: 70, y: 112, specs: [["Driver", "6.5″ woven Kevlar"], ["Range", "45 Hz – 20 kHz"], ["Excursion", "±7 mm"]] },
  { id: "port", name: "Bass port", x: 70, y: 173, specs: [["Type", "Front-firing slot"], ["Tuning", "42 Hz"], ["Noise", "< 18 dBA"]] },
  { id: "amp", name: "Amplifier", x: 113, y: 22, specs: [["Class", "D, bi-amped"], ["Power", "50 W + 30 W"], ["Inputs", "XLR · TRS · RCA"]] },
];

function Speaker() {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block" aria-hidden>
      <rect x="10" y="6" width="120" height="188" rx="14" fill="var(--muted)" stroke="var(--border)" strokeWidth="2" />
      <rect x="16" y="12" width="108" height="176" rx="10" fill="none" stroke="var(--border)" strokeWidth="1" />
      <circle cx="70" cy="48" r="20" fill="var(--card)" stroke="var(--border)" strokeWidth="2" />
      <circle cx="70" cy="48" r="11" fill="var(--secondary)" stroke="var(--muted-foreground)" strokeOpacity="0.4" />
      <circle cx="70" cy="48" r="4" fill="var(--muted-foreground)" fillOpacity="0.5" />
      <circle cx="70" cy="112" r="42" fill="var(--card)" stroke="var(--border)" strokeWidth="2" />
      <circle cx="70" cy="112" r="34" fill="var(--secondary)" stroke="var(--muted-foreground)" strokeOpacity="0.25" />
      {[26, 20, 14].map((r) => (
        <circle key={r} cx="70" cy="112" r={r} fill="none" stroke="var(--muted-foreground)" strokeOpacity="0.18" />
      ))}
      <circle cx="70" cy="112" r="9" fill="var(--muted-foreground)" fillOpacity="0.45" />
      <rect x="44" y="166" width="52" height="14" rx="7" fill="var(--foreground)" fillOpacity="0.75" />
      <circle cx="113" cy="22" r="3.5" fill="var(--success)" />
      <rect x="22" y="19" width="26" height="6" rx="3" fill="var(--muted-foreground)" fillOpacity="0.3" />
    </svg>
  );
}

export function SpecInspector({ parts = DEFAULT_PARTS, title = "Monitor S6", magnet = 60, zoom = 2, lensSize = 56, className }: SpecInspectorProps) {
  const [active, setActive] = useState<number>(1);
  const x = useMotionValue(parts[1]?.x ?? W / 2);
  const y = useMotionValue(parts[1]?.y ?? H / 2);
  const r = lensSize / 2;
  const lensX = useTransform(x, (v) => v - r);
  const lensY = useTransform(y, (v) => v - r);
  // The magnified drawing moves the other way, so the lens shows what is under it.
  const innerX = useTransform(x, (v) => r - v * zoom);
  const innerY = useTransform(y, (v) => r - v * zoom);

  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const anims = useRef<{ stop: () => void }[]>([]);
  const stopAnims = () => {
    anims.current.forEach((a) => a.stop());
    anims.current = [];
  };
  useEffect(() => stopAnims, []);

  const settle = (i: number) => {
    const p = parts[i];
    if (!p) return;
    stopAnims();
    const spring = { type: "spring" as const, stiffness: 380, damping: 24 };
    anims.current = [animate(x, p.x, spring), animate(y, p.y, spring)];
    setActive(i);
  };

  const nearest = (px: number, py: number) => {
    let best = -1;
    let bestD = MAGNET_RANGE;
    parts.forEach((p, i) => {
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };

  const local = (e: ReactPointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return { px: ((e.clientX - b.left) / b.width) * W, py: ((e.clientY - b.top) / b.height) * H };
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.pointerType === "mouse" && e.button !== 0) || !box.current) return;
    stopAnims();
    e.currentTarget.setPointerCapture(e.pointerId);
    const { px, py } = local(e);
    // Grabbing the lens keeps the offset; pressing elsewhere jumps it there.
    const onLens = Math.hypot(px - x.get(), py - y.get()) <= r;
    drag.current = { id: e.pointerId, dx: onLens ? x.get() - px : 0, dy: onLens ? y.get() - py : 0 };
    move(px, py);
  };
  const move = (px: number, py: number) => {
    const d = drag.current;
    if (!d) return;
    let tx = Math.max(0, Math.min(W, px + d.dx));
    let ty = Math.max(0, Math.min(H, py + d.dy));
    const i = nearest(tx, ty);
    if (i >= 0) {
      // Pull toward the part, harder the closer it is.
      const p = parts[i];
      const k = (magnet / 100) * (1 - Math.hypot(p.x - tx, p.y - ty) / MAGNET_RANGE);
      tx += (p.x - tx) * k;
      ty += (p.y - ty) * k;
    }
    x.set(tx);
    y.set(ty);
    if (i >= 0 && i !== active) setActive(i);
    if (i < 0 && active !== -1) setActive(-1);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    const { px, py } = local(e);
    move(px, py);
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    const i = nearest(x.get(), y.get());
    if (i >= 0) settle(i);
  };

  const part = active >= 0 ? parts[active] : null;
  return (
    <div className={cn("flex w-[21rem] max-w-full items-center gap-4 rounded-2xl border bg-card p-3 shadow-card", className)}>
      <div
        ref={box}
        dir="ltr"
        className="relative shrink-0 cursor-grab touch-none select-none active:cursor-grabbing"
        style={{ width: W, height: H }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <Speaker />
        {parts.map((p, i) => (
          <span
            key={p.id}
            aria-hidden
            className={cn("pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors", i === active ? "bg-transparent" : "bg-primary/70")}
            style={{ left: p.x, top: p.y }}
          />
        ))}
        <motion.div
          role="slider"
          tabIndex={0}
          aria-label={`Inspect ${title}`}
          aria-valuemin={0}
          aria-valuemax={parts.length - 1}
          aria-valuenow={Math.max(0, active)}
          aria-valuetext={part ? part.name : "No part selected"}
          onKeyDown={(e) => {
            const n = parts.length;
            const cur = Math.max(0, active);
            const go: Record<string, number> = { ArrowRight: cur + 1, ArrowDown: cur + 1, ArrowLeft: cur - 1, ArrowUp: cur - 1, Home: 0, End: n - 1 };
            if (!(e.key in go)) return;
            e.preventDefault();
            settle((go[e.key] + n) % n);
          }}
          style={{ x: lensX, y: lensY, width: lensSize, height: lensSize }}
          className="absolute start-0 top-0 overflow-hidden rounded-full border-2 border-primary bg-card shadow-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <motion.div aria-hidden className="absolute start-0 top-0 origin-top-left" style={{ x: innerX, y: innerY, scale: zoom }}>
            <Speaker />
          </motion.div>
          <Crosshair aria-hidden className="absolute inset-0 m-auto size-4 text-primary opacity-70" strokeWidth={1.5} />
        </motion.div>
      </div>

      <div className="min-w-0 flex-1" aria-live="polite">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{title}</p>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={part?.id ?? "none"}
            initial={{ opacity: 0, y: 8, filter: "blur(3px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -8, filter: "blur(3px)" }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
          >
            {part ? (
              <>
                <p className="mt-0.5 text-base font-semibold">{part.name}</p>
                <dl className="mt-2 space-y-1.5">
                  {part.specs.map(([k, v], i) => (
                    <motion.div
                      key={k}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.04 * (i + 1), type: "spring", stiffness: 420, damping: 30 }}
                      className="flex flex-col border-b border-dashed pb-1.5 last:border-0"
                    >
                      <dt className="text-[11px] text-muted-foreground">{k}</dt>
                      <dd className="text-sm font-medium">{v}</dd>
                    </motion.div>
                  ))}
                </dl>
              </>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">Drag the lens over a part to see its specs.</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
