// Option wheel: a horizontal dial of options that turns like a drum seen from
// above. Drag or flick it sideways; it coasts, then springs so one option sits
// under the notch. Options bend away on a cylinder (rotateY) and fade toward the
// edges, and a ruler of ticks underneath slides with them. Tap an option to
// jump to it, or use the mouse wheel. It is a role="slider" with aria-valuetext,
// so ← → / Home / End work from the keyboard. In RTL the options run right to
// left and every gesture and arrow key mirrors.

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls, type MotionValue } from "motion/react";

import { cn } from "@/lib/cn";

export type OptionWheelProps = {
  options?: string[];
  value?: number;
  defaultValue?: number;
  onChange?: (index: number) => void;
  label?: string;
  /** Width of one option in px. */
  itemWidth?: number;
  /** How strongly the dial curves: degrees per option, 0 for flat. */
  curve?: number;
  /** Show the ruler of ticks under the options. */
  ticks?: boolean;
  className?: string;
};

function Option({ i, pos, w, curve, dir, label, selected }: { i: number; pos: MotionValue<number>; w: number; curve: number; dir: number; label: string; selected: boolean }) {
  const d = useTransform(pos, (p) => i - p / w);
  const x = useTransform(d, (r) => {
    if (curve <= 0) return dir * r * w;
    const rad = (curve * Math.PI) / 180;
    const a = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, r * rad));
    return dir * (w / rad) * Math.sin(a);
  });
  const ry = useTransform(d, (r) => dir * Math.max(-90, Math.min(90, r * curve)));
  const opacity = useTransform(d, (r) => Math.max(0, 1 - Math.abs(r) * 0.32));
  const scale = useTransform(d, (r) => 1 - Math.min(1, Math.abs(r)) * 0.12);
  return (
    <motion.div
      aria-hidden
      style={{ x, rotateY: ry, opacity, scale, width: w, marginInlineStart: -w / 2 }}
      className={cn(
        "absolute start-1/2 top-0 flex h-11 items-center justify-center text-sm font-medium whitespace-nowrap transition-colors [backface-visibility:hidden]",
        selected ? "text-foreground" : "text-muted-foreground",
      )}
    >
      {label}
    </motion.div>
  );
}

export function OptionWheel({
  options = ["Never", "Daily", "Weekdays", "Weekly", "Every 2 weeks", "Monthly", "Yearly"],
  value: controlled,
  defaultValue = 3,
  onChange,
  label = "Repeat",
  itemWidth = 104,
  curve = 24,
  ticks = true,
  className,
}: OptionWheelProps) {
  const [inner, setInner] = useState(defaultValue);
  const index = controlled ?? inner;
  const w = itemWidth;
  const pos = useMotionValue(index * w); // distance travelled along the reading direction
  const el = useRef<HTMLDivElement>(null);
  const [dir, setDir] = useState(1);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const settled = useRef(index);
  const lastSize = useRef(w);
  const live = useRef({ onChange, count: options.length, dir });
  live.current = { onChange, count: options.length, dir };
  const drag = useRef<{ id: number; startX: number; startP: number; moved: boolean; samples: { x: number; t: number }[] } | null>(null);

  useLayoutEffect(() => {
    if (el.current) setDir(getComputedStyle(el.current).direction === "rtl" ? -1 : 1);
  }, []);

  const select = (i: number, velocity = 0) => {
    const idx = Math.max(0, Math.min(live.current.count - 1, i));
    anim.current?.stop();
    settled.current = idx;
    anim.current = animate(pos, idx * w, { type: "spring", stiffness: 320, damping: 32, velocity });
    setInner(idx);
    live.current.onChange?.(idx);
  };

  useEffect(() => {
    // A new row size: jump straight to the same item at the new spacing.
    if (lastSize.current !== w) {
      lastSize.current = w;
      anim.current?.stop();
      settled.current = index;
      pos.set(index * w);
      return;
    }
    if (drag.current) return;
    if (index === settled.current) {
      return;
    }
    settled.current = index;
    anim.current?.stop();
    anim.current = animate(pos, index * w, { type: "spring", stiffness: 320, damping: 32 });
  }, [index, w, pos]);
  useEffect(() => () => anim.current?.stop(), []);

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    let acc = 0;
    const onWheel = (e: WheelEvent) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX * live.current.dir : e.deltaY;
      e.preventDefault();
      acc += delta;
      if (Math.abs(acc) < 30) return;
      const step = Math.sign(acc);
      acc = 0;
      select(settled.current + step);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
    // select only reads refs; rebinding per option width is enough.
  }, [w]);

  const max = (options.length - 1) * w;
  const rubber = (p: number) => (p < 0 ? p * 0.35 : p > max ? max + (p - max) * 0.35 : p);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    anim.current?.stop();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startX: e.clientX, startP: pos.get(), moved: false, samples: [{ x: e.clientX, t: e.timeStamp }] };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    if (Math.abs(dx) > 4) d.moved = true;
    d.samples = [...d.samples.slice(-5), { x: e.clientX, t: e.timeStamp }];
    pos.set(rubber(d.startP - dir * dx));
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      const rect = e.currentTarget.getBoundingClientRect();
      const steps = Math.round(((e.clientX - (rect.left + rect.width / 2)) * dir) / w);
      select(settled.current + steps);
      return;
    }
    const a = d.samples[0];
    const b = d.samples[d.samples.length - 1];
    const velocity = (-dir * (b.x - a.x) * 1000) / Math.max(1, b.t - a.t);
    select(Math.round((pos.get() + velocity * 0.16) / w), velocity);
  };

  // The ruler moves with the options, with five ticks per option.
  const tickShift = useTransform(pos, (p) => -dir * (p % w) * 1);

  return (
    <div className={cn("flex w-full max-w-80 flex-col items-center gap-2", className)}>
      <div className="flex items-baseline gap-1.5 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <motion.span key={index} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="font-medium text-foreground">
          {options[index]}
        </motion.span>
      </div>
      <div
        ref={el}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={options.length - 1}
        aria-valuenow={index}
        aria-valuetext={options[index]}
        onKeyDown={(e) => {
          const fwd = dir === 1 ? "ArrowRight" : "ArrowLeft";
          const back = dir === 1 ? "ArrowLeft" : "ArrowRight";
          if (e.key === fwd || e.key === "ArrowDown") select(settled.current + 1);
          else if (e.key === back || e.key === "ArrowUp") select(settled.current - 1);
          else if (e.key === "Home") select(0);
          else if (e.key === "End") select(options.length - 1);
          else return;
          e.preventDefault();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ perspective: 700 }}
        className="relative h-[4.5rem] w-full cursor-grab touch-none overflow-hidden rounded-2xl border bg-card shadow-card select-none [transform-style:preserve-3d] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
      >
        {/* Selection lens under the notch. */}
        <div aria-hidden className="absolute start-1/2 top-1.5 h-8 -translate-x-1/2 rounded-full bg-muted rtl:translate-x-1/2" style={{ width: w - 12 }} />
        <div aria-hidden className="absolute start-1/2 top-0 h-1.5 w-6 -translate-x-1/2 rounded-b-full bg-primary rtl:translate-x-1/2" />
        <div className="relative top-0.5">
          {options.map((o, i) => (
            <Option key={o} i={i} pos={pos} w={w} curve={curve} dir={dir} label={o} selected={i === index} />
          ))}
        </div>
        {ticks && (
          <div aria-hidden className="absolute inset-x-0 bottom-2 h-3 [mask-image:linear-gradient(to_right,transparent,black_30%,black_70%,transparent)]">
            <motion.div style={{ x: tickShift }} className="absolute inset-y-0 start-1/2 flex" >
              {Array.from({ length: 41 }, (_, t) => (
                <span
                  key={t}
                  className={cn("absolute bottom-0 w-px rounded-full", (t - 20) % 5 === 0 ? "h-3 bg-muted-foreground/70" : "h-1.5 bg-muted-foreground/35")}
                  style={{ insetInlineStart: (t - 20) * (w / 5) }}
                />
              ))}
            </motion.div>
          </div>
        )}
        <div aria-hidden className="absolute bottom-1.5 start-1/2 h-4 w-0.5 -translate-x-1/2 rounded-full bg-primary rtl:translate-x-1/2" />
      </div>
    </div>
  );
}
