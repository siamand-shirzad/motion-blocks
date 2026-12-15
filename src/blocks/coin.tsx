// Coin: a coin you flick upward to toss. It leaves your thumb with the speed
// of the flick, spins end over end in 3D, grows as it rises toward you and
// lands with a small bounce on heads or tails, while its shadow shrinks and
// returns. A tap tosses it with a normal flick. The coin is a real button
// (Enter or Space tosses), results are announced, and the last few tosses are
// kept as a tally. With reduced motion the result simply appears.

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { Star } from "lucide-react";

import { cn } from "@/lib/cn";

export type CoinSide = "heads" | "tails";

export type CoinProps = {
  /** Full turns in a normal toss. */
  spins?: number;
  /** Height of a normal toss, in px. */
  height?: number;
  /** Coin diameter, in px. */
  size?: number;
  onResult?: (side: CoinSide) => void;
  className?: string;
};

const EDGE_LAYERS = 6;

export function Coin({ spins = 6, height = 110, size = 88, onResult, className }: CoinProps) {
  const reduce = useReducedMotion();
  const y = useMotionValue(0);
  const rot = useMotionValue(0);
  const scale = useTransform(y, [-height * 1.6, 0], [1.35, 1]);
  const shadowScale = useTransform(y, [-height * 1.6, 0], [0.45, 1]);
  const shadowOpacity = useTransform(y, [-height * 1.6, 0], [0.12, 0.35]);
  const [side, setSide] = useState<CoinSide>("heads");
  const [history, setHistory] = useState<CoinSide[]>([]);
  const [busy, setBusy] = useState(false);
  const dragged = useRef(false);

  const toss = (power = 1) => {
    if (busy) return;
    const next: CoinSide = Math.random() < 0.5 ? "heads" : "tails";
    const done = () => {
      setSide(next);
      setHistory((h) => [next, ...h].slice(0, 10));
      setBusy(false);
      onResult?.(next);
    };
    setBusy(true);
    const base = Math.round(rot.get() / 360) * 360;
    const target = base + Math.round(spins * power) * 360 + (next === "tails" ? 180 : 0);
    if (reduce) {
      rot.set(target);
      done();
      return;
    }
    const peak = height * power;
    const t = 0.55 + 0.35 * power;
    animate(y, [y.get(), -peak, 0, -peak * 0.06, 0], { duration: t + 0.2, times: [0, 0.42, 0.82, 0.91, 1], ease: ["easeOut", "easeIn", "easeOut", "easeIn"] });
    animate(rot, target, { duration: t * 0.82, ease: [0.15, 0.55, 0.35, 1] }).then(done);
  };

  // A flick: follow the finger a little (rubber-banded), then toss with the release speed.
  const drag = useRef<{ id: number; y0: number; moved: boolean; samples: { y: number; t: number }[] } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (busy || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag.current = { id: e.pointerId, y0: e.clientY, moved: false, samples: [{ y: e.clientY, t: e.timeStamp }] };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.abs(dy) > 5) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!d.moved) return;
    y.set(dy * 0.3);
    d.samples = [...d.samples.slice(-5), { y: e.clientY, t: e.timeStamp }];
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return;
    dragged.current = true;
    const recent = d.samples.filter((q) => e.timeStamp - q.t < 120);
    const a = recent[0] ?? d.samples[0];
    const v = recent.length > 1 ? -((e.clientY - a.y) / Math.max(8, e.timeStamp - a.t)) * 1000 : 0;
    // Only an upward flick tosses; a slow drag just springs back.
    if (v > 250) toss(Math.min(1.6, Math.max(0.6, v / 1200)));
    else animate(y, 0, { type: "spring", stiffness: 500, damping: 25 });
  };

  const heads = history.filter((h) => h === "heads").length;
  const face = "absolute inset-0 flex flex-col items-center justify-center rounded-full [backface-visibility:hidden]";
  const metal = {
    background: "radial-gradient(circle at 35% 30%, color-mix(in oklch, var(--warning) 45%, oklch(1 0 0)), var(--warning) 55%, color-mix(in oklch, var(--warning) 70%, oklch(0.3 0.05 60)))",
    boxShadow: "inset 0 0 0 4px color-mix(in oklch, var(--warning) 70%, oklch(0.3 0.05 60)), inset 0 0 0 6px color-mix(in oklch, var(--warning) 50%, oklch(1 0 0))",
  };

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div className="relative flex items-end justify-center" style={{ height: size + height * 0.9, width: size * 2, perspective: 700 }}>
        <motion.div aria-hidden className="absolute bottom-0 h-3 rounded-[50%] bg-foreground blur-[3px]" style={{ width: size * 0.8, scale: shadowScale, opacity: shadowOpacity }} />
        <motion.button
          type="button"
          aria-label={busy ? "Coin in the air" : `Toss coin, showing ${side}`}
          aria-disabled={busy}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClick={() => {
            if (dragged.current) dragged.current = false;
            else toss();
          }}
          style={{ y, scale, width: size, height: size, marginBottom: 8 }}
          className="relative cursor-grab touch-none rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
        >
          <motion.div className="absolute inset-0" style={{ rotateX: rot, transformPerspective: 700, transformStyle: "preserve-3d" }}>
            {/* Edge: a few stacked discs give the coin thickness when it is side on. */}
            {Array.from({ length: EDGE_LAYERS }, (_, i) => (
              <div key={i} className="absolute inset-0 rounded-full" style={{ transform: `translateZ(${i - EDGE_LAYERS / 2 + 0.5}px)`, background: "color-mix(in oklch, var(--warning) 65%, oklch(0.3 0.05 60))" }} />
            ))}
            <div className={face} style={{ ...metal, transform: `translateZ(${EDGE_LAYERS / 2}px)` }}>
              <Star className="size-1/3 fill-current text-foreground/45" aria-hidden />
              <span className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/55">Heads</span>
            </div>
            <div className={face} style={{ ...metal, transform: `rotateX(180deg) translateZ(${EDGE_LAYERS / 2}px)` }}>
              <span className="text-2xl font-black leading-none text-foreground/50">1</span>
              <span className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/55">Tails</span>
            </div>
          </motion.div>
        </motion.button>
      </div>
      <div className="mt-3 flex h-6 items-center gap-1" aria-hidden>
        {history.map((h, i) => (
          <motion.span
            key={history.length - i}
            layout
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 - i * 0.07 }}
            className={cn("flex size-5 items-center justify-center rounded-full text-[10px] font-bold", h === "heads" ? "bg-warning/25 text-foreground" : "bg-muted text-muted-foreground")}
          >
            {h === "heads" ? "H" : "T"}
          </motion.span>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
        {history.length ? `${side === "heads" ? "Heads" : "Tails"} · ${heads} heads, ${history.length - heads} tails` : "Flick the coin up, or tap it"}
      </p>
    </div>
  );
}
