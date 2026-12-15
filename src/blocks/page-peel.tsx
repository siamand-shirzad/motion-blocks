// Page peel: a card with a dog-eared corner that you peel back like a sticker
// to reveal what is underneath. The fold is real geometry: the crease is the
// perpendicular bisector between the corner and your finger, the page is
// clipped along it and the flap is the cut-off piece mirrored across it, shaded
// from a bright crease to a darker tip. Let go past the threshold and the page
// peels away; otherwise it lays itself back down. The corner is a real button:
// Enter or Space peels it off or puts it back. The dog-ear sits at the bottom
// inline end, so it moves to the left corner in RTL.

import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { Gift, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";

export type PagePeelProps = {
  /** What the page covers. */
  reveal?: ReactNode;
  /** The page itself. */
  children?: ReactNode;
  width?: number;
  height?: number;
  /** Share of the diagonal you must peel before it comes off, 20 to 90 (%). */
  threshold?: number;
  /** Size of the resting dog-ear, in px. */
  curl?: number;
  /** How lively it settles, 0 to 100. */
  bounce?: number;
  onPeel?: (peeled: boolean) => void;
  className?: string;
};

type Pt = { x: number; y: number };

/** Clip a polygon to the half-plane (q - m)·n <= 0 (Sutherland–Hodgman against one edge). */
function clipHalf(poly: Pt[], m: Pt, n: Pt, keepInside: boolean) {
  const side = (q: Pt) => ((q.x - m.x) * n.x + (q.y - m.y) * n.y) * (keepInside ? 1 : -1);
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sa = side(a);
    const sb = side(b);
    if (sa <= 0) out.push(a);
    if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) {
      const t = sa / (sa - sb);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

function DefaultPage() {
  return (
    <div className="flex h-full flex-col justify-between p-5">
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-primary-foreground/70">Spring rewards</p>
        <p className="mt-1 text-lg font-semibold leading-tight text-primary-foreground">You earned a gift</p>
      </div>
      <p className="text-xs text-primary-foreground/80">Peel the corner to reveal it</p>
    </div>
  );
}

function DefaultReveal() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
      <Gift className="size-6 text-primary" aria-hidden />
      <p className="text-2xl font-bold tracking-tight">20% off</p>
      <p className="text-xs text-muted-foreground">your next order</p>
      <p dir="ltr" className="mt-1 rounded-md border border-dashed px-2 py-0.5 font-mono text-xs font-semibold">SPRING20</p>
    </div>
  );
}

export function PagePeel({
  reveal = <DefaultReveal />,
  children = <DefaultPage />,
  width = 260,
  height = 164,
  threshold = 45,
  curl = 22,
  bounce = 35,
  onPeel,
  className,
}: PagePeelProps) {
  const gradId = `peel-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // Imperative animations ignore MotionConfig, so honour reduced motion here: jump instead of animating.
  const reduce = useReducedMotion();
  const motionOr = <T,>(o: T) => (reduce ? { type: false as const } : o);
  const root = useRef<HTMLDivElement>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);

  const W = width;
  const H = height;
  const corner: Pt = { x: rtl ? 0 : W, y: H };
  const sx = rtl ? 1 : -1; // direction from the corner into the page, along x
  const rest = (c: number): Pt => ({ x: corner.x + sx * c, y: corner.y - c });
  const gone: Pt = { x: corner.x + sx * W * 2.4, y: corner.y - H * 2.4 };

  const px = useMotionValue(rest(curl).x);
  const py = useMotionValue(rest(curl).y);
  const [pt, setPt] = useState<Pt>(rest(curl));
  useEffect(() => {
    const sync = () => setPt({ x: px.get(), y: py.get() });
    const a = px.on("change", sync);
    const b = py.on("change", sync);
    return () => {
      a();
      b();
      px.stop();
      py.stop();
    };
  }, [px, py]);

  const [peeled, setPeeled] = useState(false);
  const [hover, setHover] = useState(false);
  const spring = { type: "spring" as const, stiffness: 260, damping: 26 - bounce * 0.16 };
  const goTo = (p: Pt, opts: object = spring) => {
    animate(px, p.x, motionOr(opts));
    animate(py, p.y, motionOr(opts));
  };
  // Re-seat the dog-ear when size, direction or curl change.
  useEffect(() => {
    if (!peeled) goTo(rest(hover ? curl * 1.6 : curl));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rest() is derived from these
  }, [rtl, W, H, curl, hover]);

  const setPeel = (next: boolean) => {
    setPeeled(next);
    onPeel?.(next);
    goTo(next ? gone : rest(curl), next ? { type: "spring", stiffness: 90, damping: 18 } : spring);
  };

  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const local = (e: ReactPointerEvent) => {
    const r = root.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (peeled || (e.pointerType === "mouse" && e.button !== 0)) return;
    const p = local(e);
    drag.current = { id: e.pointerId, dx: px.get() - p.x, dy: py.get() - p.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const p = local(e);
    px.stop();
    py.stop();
    px.set(p.x + d.dx);
    py.set(p.y + d.dy);
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    const pulled = Math.hypot(px.get() - corner.x, py.get() - corner.y) / Math.hypot(W, H);
    if (pulled * 100 >= threshold) setPeel(true);
    else goTo(rest(curl));
  };

  // Fold geometry.
  const rect: Pt[] = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }];
  const len = Math.hypot(corner.x - pt.x, corner.y - pt.y);
  let pageClip = "none";
  let flap: Pt[] = [];
  let mid: Pt = corner;
  if (len > 0.5) {
    const n = { x: (corner.x - pt.x) / len, y: (corner.y - pt.y) / len };
    mid = { x: (corner.x + pt.x) / 2, y: (corner.y + pt.y) / 2 };
    const page = clipHalf(rect, mid, n, true);
    const cut = clipHalf(rect, mid, n, false);
    pageClip = page.length ? `polygon(${page.map((q) => `${q.x.toFixed(1)}px ${q.y.toFixed(1)}px`).join(",")})` : "polygon(0 0)";
    flap = cut.map((q) => {
      const k = 2 * ((q.x - mid.x) * n.x + (q.y - mid.y) * n.y);
      return { x: q.x - k * n.x, y: q.y - k * n.y };
    });
  }
  const shadow = Math.min(1, len / 120);
  // Once the page is past its own diagonal it is leaving: fade the flap so it never sails across the screen.
  const flapOpacity = Math.max(0, Math.min(1, 1 - (len / Math.hypot(W, H) - 1.1) / 0.7));

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div ref={root} className="relative select-none" style={{ width: W, height: H }} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
        {/* What lies underneath. */}
        <div className="absolute inset-0 overflow-hidden rounded-xl border border-dashed bg-muted/60" aria-hidden={!peeled}>
          {reveal}
        </div>
        {/* The page, cut along the crease. */}
        <div
          className="absolute inset-0 overflow-hidden rounded-xl bg-primary shadow-raised"
          style={{ clipPath: pageClip, backgroundImage: "radial-gradient(120% 90% at 0% 0%, oklch(1 0 0 / 0.18), transparent 60%)" }}
          aria-hidden={peeled}
        >
          {children}
        </div>
        {/* The flap: the cut-off piece mirrored across the crease, seen from the back. */}
        {flap.length > 2 && (
          <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={W} height={H} style={{ opacity: flapOpacity, filter: `drop-shadow(${sx * -3 * shadow}px ${4 * shadow}px ${6 * shadow}px oklch(0 0 0 / 0.28))` }}>
            <defs>
              <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1={mid.x} y1={mid.y} x2={pt.x} y2={pt.y}>
                <stop offset="0" stopColor="var(--muted)" />
                <stop offset="0.18" stopColor="var(--card)" />
                <stop offset="1" stopColor="color-mix(in oklch, var(--muted) 70%, var(--muted-foreground))" />
              </linearGradient>
            </defs>
            <polygon points={flap.map((q) => `${q.x},${q.y}`).join(" ")} fill={`url(#${gradId})`} stroke="var(--border)" strokeWidth={0.5} />
          </svg>
        )}
        {/* The corner you grab, also the keyboard control. */}
        <motion.button
          type="button"
          aria-label={peeled ? "Put the page back" : "Peel the page"}
          aria-pressed={peeled}
          onClick={(e) => {
            // Pointer peels happen on pointer up; Enter and Space arrive here with detail 0.
            if (e.detail === 0) setPeel(!peeled);
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={cn(
            "absolute bottom-0 size-14 touch-none rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            peeled ? "pointer-events-none" : "cursor-grab active:cursor-grabbing",
          )}
          style={{ insetInlineEnd: 0 }}
        />
      </div>
      <div className="flex h-10 items-center text-xs text-muted-foreground">
        {peeled ? (
          <button type="button" onClick={() => setPeel(false)} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 font-medium hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <RotateCcw className="size-3.5" aria-hidden /> Put it back
          </button>
        ) : (
          <span>Drag the corner</span>
        )}
      </div>
    </div>
  );
}
