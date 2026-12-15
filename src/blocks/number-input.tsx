// Number input: a money or quantity field that groups thousands while you
// type ("2500000" shows as "2,500,000") and keeps the caret after the same
// digit as commas come and go. The caller always gets a plain number (or null
// when empty), so the commas never reach your API. Pasting "1,250.50" or
// "$ 3 000" cleans up; anything that isn't a number shakes the field and shows
// why instead of being swallowed. Optional − / + steppers (hold to repeat),
// ArrowUp/ArrowDown (Shift for ×10), a unit, and a short words hint under the
// field ("≈ 2.5 million") that rolls in as the magnitude changes. Values are
// clamped to min/max when the field loses focus. Digits stay left-to-right in
// RTL layouts.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type NumberInputProps = {
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number | null) => void;
  label?: string;
  /** Allow a decimal part (quantities); off for whole amounts. */
  decimals?: boolean;
  /** Most digits after the point. */
  maxFractionDigits?: number;
  min?: number;
  max?: number;
  step?: number;
  /** Shown at the inline end, e.g. "USD" or "m²". */
  unit?: string;
  /** Prefix such as "$". */
  prefix?: string;
  steppers?: boolean;
  /** The compact words hint under the field. */
  hint?: boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

const group = (int: string) => int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** Clean and group typed or pasted text; null when it isn't a number. */
export function formatNumberText(raw: string, decimals: boolean, maxFraction = 4): string | null {
  let s = raw.replace(/[\s$€£ _]/g, "");
  if (s.includes(",")) {
    if (/^-?\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, "");
    else if (/^-?[\d,]*(\.\d*)?$/.test(s)) s = s.replace(/,/g, ""); // mid-edit grouping shifts
    else return null;
  }
  if (!new RegExp(decimals ? "^-?\\d*(\\.\\d*)?$" : "^-?\\d*$").test(s)) return null;
  const neg = s.startsWith("-");
  if (neg) s = s.slice(1);
  const [intRaw, frac] = s.split(".");
  const int = intRaw.replace(/^0+(?=\d)/, "");
  if (frac !== undefined && frac.length > maxFraction) return null;
  return (neg ? "-" : "") + (frac === undefined ? group(int) : `${group(int) || "0"}.${frac}`);
}

const toText = (v: number | null | undefined, decimals: boolean, maxFraction: number) =>
  v === null || v === undefined || !Number.isFinite(v) ? "" : formatNumberText(decimals ? String(+v.toFixed(maxFraction)) : String(Math.round(v)), decimals, maxFraction) ?? "";

/** "≈ 2.5 million" style words for the hint. */
function compact(n: number) {
  const abs = Math.abs(n);
  if (abs < 1000) return null;
  const units: [number, string][] = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];
  const [size, word] = units.find(([u]) => abs >= u)!;
  const scaled = n / size;
  return { key: word, text: `≈ ${scaled.toLocaleString("en-US", { maximumFractionDigits: scaled < 10 ? 2 : 1 })} ${word}` };
}

export function NumberInput({
  value: controlled,
  defaultValue = null,
  onValueChange,
  label = "Amount",
  decimals = false,
  maxFractionDigits = 2,
  min,
  max,
  step = 1,
  unit,
  prefix,
  steppers = true,
  hint = true,
  placeholder = "0",
  disabled,
  className,
}: NumberInputProps) {
  const [inner, setInner] = useState<number | null>(defaultValue);
  const value = controlled !== undefined ? controlled : inner;
  const [text, setText] = useState(() => toText(value, decimals, maxFractionDigits));
  const [error, setError] = useState<string | null>(null);
  const focused = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const [scope, animate] = useAnimate();
  const id = useId();
  const live = useRef(value);
  live.current = value;

  // Follow outside changes, never under the user's cursor.
  useEffect(() => {
    if (!focused.current) setText(toText(value, decimals, maxFractionDigits));
  }, [value, decimals, maxFractionDigits]);

  const emit = (n: number | null) => {
    live.current = n;
    setInner(n);
    onValueChange?.(n);
  };
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  const shake = (why: string) => {
    setError(why);
    animate(scope.current, { x: [0, -6, 5, -3, 2, 0] }, { duration: 0.32 });
  };
  const nudge = (delta: number) => {
    const next = clamp(+(((live.current ?? 0) + delta).toFixed(decimals ? maxFractionDigits : 0)));
    if (next === live.current) return false;
    emit(next);
    setText(toText(next, decimals, maxFractionDigits));
    setError(null);
    return true;
  };

  // Hold a stepper to repeat, speeding up.
  const hold = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const stop = () => window.clearTimeout(hold.current);
  useEffect(() => stop, []);
  const stepProps = (delta: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0 || disabled) return;
      held.current = false;
      let wait = 130;
      const tick = () => {
        held.current = true;
        if (!nudge(delta)) return;
        wait = Math.max(35, wait * 0.85);
        hold.current = window.setTimeout(tick, wait);
      };
      hold.current = window.setTimeout(tick, 400);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onClick: () => {
      if (!held.current) nudge(delta);
      held.current = false;
    },
  });

  const words = hint && value !== null ? compact(value) : null;
  const range = min !== undefined && max !== undefined ? `Between ${min.toLocaleString("en-US")} and ${max.toLocaleString("en-US")}` : null;
  const btn = "flex w-10 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted disabled:opacity-35 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50";

  return (
    <div className={cn("flex w-64 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">{label}</label>
      <div
        ref={scope}
        className={cn(
          "flex h-11 items-stretch overflow-hidden rounded-xl border bg-card shadow-card transition-[border-color,box-shadow] duration-150",
          "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30",
          error && "border-destructive focus-within:border-destructive focus-within:ring-destructive/25",
          disabled && "opacity-60",
        )}
      >
        {steppers && (
          <button type="button" tabIndex={-1} aria-label={`Decrease ${label.toLowerCase()}`} disabled={disabled || (min !== undefined && (value ?? 0) <= min)} className={cn(btn, "border-e")} {...stepProps(-step)}>
            <Minus className="size-4" />
          </button>
        )}
        <div dir="ltr" className="flex min-w-0 flex-1 items-center gap-1 px-3">
          {prefix && <span className="text-sm text-muted-foreground">{prefix}</span>}
          <input
            ref={input}
            id={id}
            type="text"
            inputMode={decimals ? "decimal" : "numeric"}
            autoComplete="off"
            disabled={disabled}
            placeholder={placeholder}
            aria-invalid={!!error}
            aria-describedby={`${id}-hint`}
            value={text}
            onFocus={(e) => {
              focused.current = true;
              e.currentTarget.select();
            }}
            onBlur={() => {
              focused.current = false;
              if (value !== null && clamp(value) !== value) {
                emit(clamp(value));
                setText(toText(clamp(value), decimals, maxFractionDigits));
                shake(range ?? "Out of range");
                return;
              }
              setText(toText(value, decimals, maxFractionDigits));
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                nudge((e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1));
              }
            }}
            onChange={(e) => {
              const el = e.target;
              const caret = el.selectionStart ?? el.value.length;
              // Count digits (and the point) left of the caret, to put it back after the same digit.
              const keep = el.value.slice(0, caret).replace(decimals ? /[^\d.]/g : /\D/g, "").length;
              const next = formatNumberText(el.value, decimals, maxFractionDigits);
              if (next === null) {
                shake(decimals ? `Numbers only, up to ${maxFractionDigits} decimals` : "Whole numbers only");
                return;
              }
              setError(null);
              setText(next);
              const plain = next.replace(/,/g, "");
              emit(plain === "" || plain === "-" ? null : Number(plain) || 0);
              requestAnimationFrame(() => {
                if (document.activeElement !== el) return;
                let pos = 0;
                for (let seen = 0; pos < next.length && seen < keep; pos++) if (next[pos] !== ",") seen++;
                el.setSelectionRange(pos, pos);
              });
            }}
            className="h-full min-w-0 flex-1 bg-transparent text-base font-medium tabular-nums outline-none placeholder:text-muted-foreground/60"
          />
          {unit && <span className="shrink-0 text-xs font-medium text-muted-foreground">{unit}</span>}
        </div>
        {steppers && (
          <button type="button" tabIndex={-1} aria-label={`Increase ${label.toLowerCase()}`} disabled={disabled || (max !== undefined && (value ?? 0) >= max)} className={cn(btn, "border-s")} {...stepProps(step)}>
            <Plus className="size-4" />
          </button>
        )}
      </div>
      <div id={`${id}-hint`} aria-live="polite" className="relative h-4 overflow-hidden text-xs">
        <AnimatePresence mode="popLayout" initial={false}>
          {error ? (
            <motion.span key="err" className="absolute inset-x-0 text-destructive" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }}>
              {error}
            </motion.span>
          ) : words ? (
            <motion.span key={words.key} className="absolute inset-x-0 text-muted-foreground" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }}>
              {words.text}
            </motion.span>
          ) : range ? (
            <motion.span key="range" className="absolute inset-x-0 text-muted-foreground/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {range}
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
