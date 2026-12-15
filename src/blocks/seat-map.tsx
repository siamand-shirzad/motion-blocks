// Seat map: a small cinema seating chart. Press a free seat to pick it: it
// pops and fills, and the summary below lists your seats and springs the
// total. Press again to let it go. Taken seats are dimmed and disabled; if
// you hit the seat limit, the seat you pressed gives a short shake and a
// hint appears. Seats are real buttons with aria-pressed and labels such as
// "Row B, seat 4"; the chart uses one tab stop and the arrow keys move
// between seats (mirrored in RTL, where seat 1 sits at the inline start).

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";

import { cn } from "@/lib/cn";

export type SeatMapProps = {
  rows?: string[];
  /** Seats per row; an aisle sits after `aisleAfter`. */
  seatsPerRow?: number;
  aisleAfter?: number;
  /** Seat ids already sold, e.g. "B4". */
  taken?: string[];
  /** Ticket price. */
  price?: number;
  currency?: string;
  /** Most seats one booking may hold. */
  maxSeats?: number;
  /** Pop strength when a seat is picked, 0–100. */
  bounce?: number;
  onChange?: (seats: string[]) => void;
  className?: string;
};

const DEFAULT_TAKEN = ["A3", "A4", "B1", "B6", "B7", "C4", "C5", "D2", "D3"];

function Seat({
  id,
  label,
  taken,
  selected,
  focusable,
  bounce,
  shakeKey,
  onPress,
  onKeyDown,
  refCb,
}: {
  id: string;
  label: string;
  taken: boolean;
  selected: boolean;
  focusable: boolean;
  bounce: number;
  shakeKey: number;
  onPress: () => void;
  onKeyDown: (e: ReactKeyboardEvent<HTMLButtonElement>) => void;
  refCb: (el: HTMLButtonElement | null) => void;
}) {
  const controls = useAnimationControls();
  useEffect(() => {
    if (shakeKey) controls.start({ x: [0, -4, 4, -3, 3, 0], transition: { duration: 0.35 } });
  }, [shakeKey, controls]);
  return (
    <button
      ref={refCb}
      type="button"
      data-seat={id}
      aria-label={label}
      aria-pressed={selected}
      disabled={taken}
      tabIndex={focusable ? 0 : -1}
      onClick={onPress}
      onKeyDown={onKeyDown}
      className="group flex size-10 items-center justify-center rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed"
    >
      <motion.span animate={controls} className="block">
        <motion.span
          aria-hidden
          initial={false}
          animate={{ scale: selected ? [1, 1.25 + bounce / 400, 1] : 1 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className={cn(
            "block h-5 w-6 rounded-t-lg rounded-b-sm border-b-[3px] transition-colors",
            taken ? "border-border bg-muted" : selected ? "border-primary bg-primary" : "border-chart-2/60 bg-chart-2/25 group-hover:bg-chart-2/45",
          )}
        />
      </motion.span>
    </button>
  );
}

export function SeatMap({
  rows = ["A", "B", "C", "D"],
  seatsPerRow = 7,
  aisleAfter = 3,
  taken = DEFAULT_TAKEN,
  price = 14,
  currency = "$",
  maxSeats = 4,
  bounce = 40,
  onChange,
  className,
}: SeatMapProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const [focus, setFocus] = useState(() => rows.flatMap((r) => Array.from({ length: seatsPerRow }, (_, i) => `${r}${i + 1}`)).find((id) => !taken.includes(id)) ?? "");
  const [shake, setShake] = useState<{ id: string; n: number }>({ id: "", n: 0 });
  const [hint, setHint] = useState(false);
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const box = useRef<HTMLDivElement>(null);
  const hintTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(hintTimer.current), []);

  const toggle = (id: string) => {
    setFocus(id);
    if (picked.includes(id)) {
      const next = picked.filter((s) => s !== id);
      setPicked(next);
      onChange?.(next);
      return;
    }
    if (picked.length >= maxSeats) {
      setShake((s) => ({ id, n: s.n + 1 }));
      setHint(true);
      window.clearTimeout(hintTimer.current);
      hintTimer.current = window.setTimeout(() => setHint(false), 1800);
      return;
    }
    const next = [...picked, id].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    setPicked(next);
    onChange?.(next);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>, r: number, s: number) => {
    const rtl = box.current ? getComputedStyle(box.current).direction === "rtl" : false;
    const d: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, rtl ? 1 : -1],
      ArrowRight: [0, rtl ? -1 : 1],
    };
    const step = d[e.key];
    if (!step) return;
    e.preventDefault();
    let nr = r;
    let ns = s;
    // Walk in that direction, skipping sold seats, until a free one turns up.
    for (let i = 0; i < Math.max(rows.length, seatsPerRow); i++) {
      nr = Math.max(0, Math.min(rows.length - 1, nr + step[0]));
      ns = Math.max(1, Math.min(seatsPerRow, ns + step[1]));
      const id = `${rows[nr]}${ns}`;
      if (!taken.includes(id)) {
        setFocus(id);
        refs.current.get(id)?.focus();
        return;
      }
    }
  };

  const total = picked.length * price;
  return (
    <div ref={box} className={cn("w-fit max-w-full rounded-2xl border bg-card p-3 shadow-card", className)}>
      <div aria-hidden className="mx-auto h-2 w-4/5 rounded-[50%] border-t-2 border-primary/50" />
      <p className="-mt-1 mb-0.5 text-center text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Screen</p>
      <div role="group" aria-label="Seats" className="flex flex-col">
        {rows.map((row, r) => (
          <div key={row} className="flex items-center">
            <span aria-hidden className="w-4 text-[10px] font-medium text-muted-foreground">{row}</span>
            {Array.from({ length: seatsPerRow }, (_, i) => {
              const s = i + 1;
              const id = `${row}${s}`;
              const isTaken = taken.includes(id);
              return (
                <div key={id} className={cn("flex", s === aisleAfter && "me-3")}>
                  <Seat
                    id={id}
                    label={`Row ${row}, seat ${s}${isTaken ? ", sold" : `, ${currency}${price}`}`}
                    taken={isTaken}
                    selected={picked.includes(id)}
                    focusable={focus === id}
                    bounce={bounce}
                    shakeKey={shake.id === id ? shake.n : 0}
                    onPress={() => toggle(id)}
                    onKeyDown={(e) => onKeyDown(e, r, s)}
                    refCb={(el) => {
                      if (el) refs.current.set(id, el);
                      else refs.current.delete(id);
                    }}
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-2 flex h-9 items-center justify-between gap-3 border-t pt-2 text-xs" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={hint ? "hint" : picked.join(",") || "none"}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={cn("min-w-0 truncate", hint ? "font-medium text-warning" : "text-muted-foreground")}
          >
            {hint ? `Up to ${maxSeats} seats per booking` : picked.length ? `Seats ${picked.join(", ")}` : "Pick your seats"}
          </motion.span>
        </AnimatePresence>
        <span dir="ltr" className="shrink-0 text-sm font-semibold tabular-nums">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={total} className="inline-block" initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }} transition={{ type: "spring", stiffness: 500, damping: 30 }}>
              {currency}
              {total.toFixed(2)}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
    </div>
  );
}
