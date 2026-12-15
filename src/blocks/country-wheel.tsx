// Country wheel: a drum of countries with their dialling codes, for a phone
// number field. Drag and flick it; it coasts and springs one country into the
// lens in the middle, where the row grows slightly as if under glass. Rows bend
// away on a cylinder and fade. Tap a row, scroll, or focus it and type the first
// letters of a country to jump there (type-ahead). It is a role="spinbutton"
// with aria-valuetext, so ↑ ↓ / Page Up/Down / Home / End work too. Text aligns
// to the inline start, so it reads correctly in RTL; dial codes stay LTR.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls, type MotionValue } from "motion/react";

import { cn } from "@/lib/cn";

export type Country = { code: string; name: string; dial: string };

export type CountryWheelProps = {
  countries?: Country[];
  value?: string;
  defaultValue?: string;
  onChange?: (country: Country) => void;
  label?: string;
  /** Height of one row in px. */
  itemHeight?: number;
  /** How strongly the drum curves: degrees per row, 0 for flat. */
  curve?: number;
  /** Extra size of the row in the lens, in percent. */
  magnify?: number;
  /** Show the dialling code at the end of each row. */
  showDial?: boolean;
  className?: string;
};

export const COUNTRIES: Country[] = [
  { code: "AR", name: "Argentina", dial: "+54" },
  { code: "AU", name: "Australia", dial: "+61" },
  { code: "AT", name: "Austria", dial: "+43" },
  { code: "BE", name: "Belgium", dial: "+32" },
  { code: "BR", name: "Brazil", dial: "+55" },
  { code: "CA", name: "Canada", dial: "+1" },
  { code: "DK", name: "Denmark", dial: "+45" },
  { code: "EG", name: "Egypt", dial: "+20" },
  { code: "FI", name: "Finland", dial: "+358" },
  { code: "FR", name: "France", dial: "+33" },
  { code: "DE", name: "Germany", dial: "+49" },
  { code: "IN", name: "India", dial: "+91" },
  { code: "IE", name: "Ireland", dial: "+353" },
  { code: "IT", name: "Italy", dial: "+39" },
  { code: "JP", name: "Japan", dial: "+81" },
  { code: "MX", name: "Mexico", dial: "+52" },
  { code: "NL", name: "Netherlands", dial: "+31" },
  { code: "NZ", name: "New Zealand", dial: "+64" },
  { code: "NO", name: "Norway", dial: "+47" },
  { code: "PT", name: "Portugal", dial: "+351" },
  { code: "KR", name: "South Korea", dial: "+82" },
  { code: "ES", name: "Spain", dial: "+34" },
  { code: "SE", name: "Sweden", dial: "+46" },
  { code: "CH", name: "Switzerland", dial: "+41" },
  { code: "AE", name: "United Arab Emirates", dial: "+971" },
  { code: "GB", name: "United Kingdom", dial: "+44" },
  { code: "US", name: "United States", dial: "+1" },
];

function Row({ i, y, h, curve, magnify, country, showDial }: { i: number; y: MotionValue<number>; h: number; curve: number; magnify: number; country: Country; showDial: boolean }) {
  const d = useTransform(y, (v) => i + v / h);
  const ty = useTransform(d, (r) => {
    if (curve <= 0) return r * h;
    const rad = (curve * Math.PI) / 180;
    const a = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, r * rad));
    return (h / rad) * Math.sin(a);
  });
  const rx = useTransform(d, (r) => Math.max(-90, Math.min(90, -r * curve)));
  const opacity = useTransform(d, (r) => Math.max(0, 1 - Math.abs(r) * 0.3));
  const scale = useTransform(d, (r) => 1 + (magnify / 100) * Math.max(0, 1 - Math.abs(r)));
  return (
    <motion.div
      aria-hidden
      style={{ y: ty, rotateX: rx, opacity, scale, height: h, marginTop: -h / 2 }}
      className="absolute inset-x-0 top-1/2 flex items-center gap-2.5 px-4 [backface-visibility:hidden]"
    >
      <span className="flex h-5 w-7 shrink-0 items-center justify-center rounded-[5px] bg-muted text-[10px] font-semibold tracking-wide text-muted-foreground ring-1 ring-border ring-inset">
        {country.code}
      </span>
      <span className="min-w-0 flex-1 truncate text-start text-sm font-medium">{country.name}</span>
      {showDial && (
        <span dir="ltr" className="text-sm text-muted-foreground tabular-nums">
          {country.dial}
        </span>
      )}
    </motion.div>
  );
}

export function CountryWheel({
  countries = COUNTRIES,
  value: controlled,
  defaultValue = "GB",
  onChange,
  label = "Country",
  itemHeight = 40,
  curve = 20,
  magnify = 8,
  showDial = true,
  className,
}: CountryWheelProps) {
  const [inner, setInner] = useState(defaultValue);
  const code = controlled ?? inner;
  const index = Math.max(0, countries.findIndex((c) => c.code === code));
  const h = itemHeight;
  const rows = 5;
  const y = useMotionValue(-index * h);
  const el = useRef<HTMLDivElement>(null);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const settled = useRef(index);
  const lastSize = useRef(h);
  const live = useRef({ onChange, countries });
  live.current = { onChange, countries };
  const drag = useRef<{ id: number; startY: number; startV: number; moved: boolean; samples: { y: number; t: number }[] } | null>(null);
  const typed = useRef({ text: "", timer: 0 });

  const snapTo = (i: number, velocity = 0) => {
    const list = live.current.countries;
    const idx = Math.max(0, Math.min(list.length - 1, i));
    anim.current?.stop();
    settled.current = idx;
    anim.current = animate(y, -idx * h, { type: "spring", stiffness: 320, damping: 33, velocity });
    setInner(list[idx].code);
    live.current.onChange?.(list[idx]);
  };

  useEffect(() => {
    // A new row size: jump straight to the same item at the new spacing.
    if (lastSize.current !== h) {
      lastSize.current = h;
      anim.current?.stop();
      settled.current = index;
      y.set(-index * h);
      return;
    }
    if (drag.current) return;
    if (index === settled.current) {
      return;
    }
    settled.current = index;
    anim.current?.stop();
    anim.current = animate(y, -index * h, { type: "spring", stiffness: 320, damping: 33 });
  }, [index, h, y]);
  useEffect(() => () => {
    anim.current?.stop();
    window.clearTimeout(typed.current.timer);
  }, []);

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
    // snapTo only reads refs; rebinding per row height is enough.
  }, [h]);

  const min = -(countries.length - 1) * h;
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
      const rect = e.currentTarget.getBoundingClientRect();
      snapTo(settled.current + Math.round((e.clientY - (rect.top + rect.height / 2)) / h));
      return;
    }
    const a = d.samples[0];
    const b = d.samples[d.samples.length - 1];
    const velocity = ((b.y - a.y) / Math.max(1, b.t - a.t)) * 1000;
    snapTo(Math.round(-(y.get() + velocity * 0.2) / h), velocity);
  };

  const typeAhead = (key: string) => {
    window.clearTimeout(typed.current.timer);
    typed.current.text += key.toLowerCase();
    typed.current.timer = window.setTimeout(() => (typed.current.text = ""), 700);
    const hit = countries.findIndex((c) => c.name.toLowerCase().startsWith(typed.current.text));
    if (hit >= 0) snapTo(hit);
  };

  const current = countries[index];
  return (
    <div className={cn("flex w-72 max-w-full flex-col gap-2", className)}>
      <div
        ref={el}
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={index}
        aria-valuemin={0}
        aria-valuemax={countries.length - 1}
        aria-valuetext={`${current.name} ${current.dial}`}
        onKeyDown={(e) => {
          const k: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 };
          if (e.key in k) {
            e.preventDefault();
            snapTo(settled.current + k[e.key]);
          } else if (e.key === "Home") snapTo(0);
          else if (e.key === "End") snapTo(countries.length - 1);
          else if (/^[a-z ]$/i.test(e.key) && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            typeAhead(e.key);
          }
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ height: h * rows, perspective: 640 }}
        className="relative cursor-grab touch-none overflow-hidden rounded-2xl border bg-card shadow-card select-none [transform-style:preserve-3d] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
      >
        <div aria-hidden className="pointer-events-none absolute inset-x-2 top-1/2 -translate-y-1/2 rounded-xl border bg-background shadow-card" style={{ height: h + 4 }} />
        {countries.map((c, i) => (
          <Row key={c.code} i={i} y={y} h={h} curve={curve} magnify={magnify} country={c} showDial={showDial} />
        ))}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-linear-to-b from-card to-transparent" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-card to-transparent" />
      </div>
    </div>
  );
}
