// Picker wheel: an iOS-style time picker made of three drums (hour, minute,
// AM/PM). Drag a drum and flick it: it coasts with momentum, then springs onto
// the nearest row. Rows curve away on a real cylinder (rotateX on a projected
// radius) and fade toward the edges. The mouse wheel, a tap on a row, and the
// keyboard (each drum is a role="spinbutton": ↑ ↓, Page Up/Down, Home/End) all
// work too. Digits stay LTR; the column order is kept in RTL as times are read.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls, type MotionValue } from "motion/react";

import { cn } from "@/lib/cn";

export type PickerWheelValue = { hour: number; minute: number; pm: boolean };

export type PickerWheelProps = {
  value?: PickerWheelValue;
  defaultValue?: PickerWheelValue;
  onChange?: (value: PickerWheelValue) => void;
  /** Minutes between rows. */
  minuteStep?: number;
  /** Height of one row in px. */
  itemHeight?: number;
  /** Rows visible at once (odd). */
  visibleRows?: number;
  /** How strongly the drum curves: degrees per row, 0 for flat. */
  curve?: number;
  label?: string;
  className?: string;
};

type ColumnProps = {
  items: string[];
  index: number;
  onChange: (index: number) => void;
  itemHeight: number;
  visibleRows: number;
  curve: number;
  label: string;
  width: string;
  align?: "start" | "center" | "end";
};

function Row({ i, y, h, curve, children, align }: { i: number; y: MotionValue<number>; h: number; curve: number; children: string; align: "start" | "center" | "end" }) {
  const d = useTransform(y, (v) => i + v / h); // rows away from the centre
  const ty = useTransform(d, (r) => {
    if (curve <= 0) return r * h;
    const rad = (curve * Math.PI) / 180;
    const a = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, r * rad));
    return (h / rad) * Math.sin(a);
  });
  const rx = useTransform(d, (r) => Math.max(-90, Math.min(90, -r * curve)));
  const opacity = useTransform(d, (r) => Math.max(0, 1 - Math.abs(r) * 0.3));
  return (
    <motion.div
      aria-hidden
      style={{ y: ty, rotateX: rx, opacity, height: h, marginTop: -h / 2 }}
      className={cn(
        "absolute inset-x-0 top-1/2 flex items-center px-3 tabular-nums [backface-visibility:hidden]",
        align === "start" ? "justify-start" : align === "end" ? "justify-end" : "justify-center",
      )}
    >
      {children}
    </motion.div>
  );
}

function Column({ items, index, onChange, itemHeight: h, visibleRows, curve, label, width, align = "center" }: ColumnProps) {
  const y = useMotionValue(-index * h);
  const el = useRef<HTMLDivElement>(null);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const settled = useRef(index);
  const lastSize = useRef(h);
  const live = useRef({ onChange, count: items.length });
  live.current = { onChange, count: items.length };
  const drag = useRef<{ id: number; startY: number; startV: number; moved: boolean; samples: { y: number; t: number }[] } | null>(null);

  const snapTo = (i: number, velocity = 0) => {
    const idx = Math.max(0, Math.min(live.current.count - 1, i));
    anim.current?.stop();
    settled.current = idx;
    anim.current = animate(y, -idx * h, { type: "spring", stiffness: 340, damping: 34, velocity });
    live.current.onChange(idx);
  };

  // Follow outside changes to the value.
  useEffect(() => {
    // A new row size: jump straight to the same item at the new spacing.
    if (lastSize.current !== h) {
      lastSize.current = h;
      anim.current?.stop();
      settled.current = index;
      y.set(-index * h);
      return;
    }
    if (index === settled.current && !drag.current) {
      return;
    }
    if (drag.current) return;
    settled.current = index;
    anim.current?.stop();
    anim.current = animate(y, -index * h, { type: "spring", stiffness: 340, damping: 34 });
  }, [index, h, y]);
  useEffect(() => () => anim.current?.stop(), []);

  // Mouse wheel and trackpad: one row per notch, without scrolling the page.
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    let acc = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      acc += e.deltaY;
      if (Math.abs(acc) < 28) return;
      const step = Math.sign(acc);
      acc = 0;
      snapTo(settled.current + step);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
    // snapTo only reads refs; binding once per row height is intended.
  }, [h]);

  const min = -(items.length - 1) * h;
  const rubber = (v: number) => (v > 0 ? v * 0.35 : v < min ? min + (v - min) * 0.35 : v);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    anim.current?.stop();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startY: e.clientY, startV: y.get(), moved: false, samples: [{ y: e.clientY, t: e.timeStamp }] };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.startY;
    if (Math.abs(dy) > 4) d.moved = true;
    d.samples = [...d.samples.slice(-5), { y: e.clientY, t: e.timeStamp }];
    y.set(rubber(d.startV + dy));
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      // A tap: pick the row under the finger.
      const rect = e.currentTarget.getBoundingClientRect();
      const rows = Math.round((e.clientY - (rect.top + rect.height / 2)) / h);
      snapTo(settled.current + rows);
      return;
    }
    const a = d.samples[0];
    const b = d.samples[d.samples.length - 1];
    const dt = Math.max(1, b.t - a.t);
    const velocity = ((b.y - a.y) / dt) * 1000; // px per second
    const projected = y.get() + velocity * 0.18;
    snapTo(Math.round(-projected / h), velocity);
  };

  return (
    <div
      ref={el}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={index}
      aria-valuemin={0}
      aria-valuemax={items.length - 1}
      aria-valuetext={items[index]}
      onKeyDown={(e) => {
        const k: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 };
        if (e.key in k) {
          e.preventDefault();
          snapTo(settled.current + k[e.key]);
        } else if (e.key === "Home") snapTo(0);
        else if (e.key === "End") snapTo(items.length - 1);
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{ height: h * visibleRows, width, perspective: 600 }}
      className="relative cursor-grab touch-none select-none overflow-hidden rounded-xl [transform-style:preserve-3d] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
    >
      {items.map((item, i) => (
        <Row key={item + i} i={i} y={y} h={h} curve={curve} align={align}>
          {item}
        </Row>
      ))}
    </div>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

export function PickerWheel({
  value: controlled,
  defaultValue = { hour: 9, minute: 30, pm: false },
  onChange,
  minuteStep = 5,
  itemHeight = 36,
  visibleRows = 5,
  curve = 22,
  label = "Time",
  className,
}: PickerWheelProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const step = Math.max(1, Math.min(30, Math.round(minuteStep)));
  const hours = Array.from({ length: 12 }, (_, i) => String(i + 1));
  const minutes = Array.from({ length: Math.ceil(60 / step) }, (_, i) => pad(i * step));
  const rows = Math.max(3, visibleRows | 1);
  const minuteIndex = Math.min(minutes.length - 1, Math.round(value.minute / step));

  const set = (patch: Partial<PickerWheelValue>) => {
    const next = { ...value, ...patch };
    setInner(next);
    onChange?.(next);
  };

  return (
    <div
      role="group"
      aria-label={label}
      dir="ltr"
      className={cn("relative flex items-center gap-1 rounded-2xl border bg-card p-2 text-lg font-medium shadow-card", className)}
    >
      {/* The selection band. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-2 top-1/2 -translate-y-1/2 rounded-xl bg-muted" style={{ height: itemHeight }} />
      {/* Fade the far rows into the card. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-1/3 rounded-t-2xl bg-linear-to-b from-card to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1/3 rounded-b-2xl bg-linear-to-t from-card to-transparent" />
      <Column items={hours} index={value.hour - 1} onChange={(i) => set({ hour: i + 1 })} itemHeight={itemHeight} visibleRows={rows} curve={curve} label="Hour" width="4rem" align="end" />
      <span aria-hidden className="relative -mx-1 text-muted-foreground">:</span>
      <Column items={minutes} index={minuteIndex} onChange={(i) => set({ minute: i * step })} itemHeight={itemHeight} visibleRows={rows} curve={curve} label="Minute" width="4rem" align="start" />
      <Column items={["AM", "PM"]} index={value.pm ? 1 : 0} onChange={(i) => set({ pm: i === 1 })} itemHeight={itemHeight} visibleRows={rows} curve={curve} label="AM or PM" width="4rem" />
    </div>
  );
}
