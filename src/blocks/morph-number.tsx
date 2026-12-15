// Morph number: a formatted number that changes digit by digit. Each place
// (ones, tens, hundreds, each decimal) keeps its own slot, so digits that
// did not change stay perfectly still while changed ones roll in from below
// when the number rises and from above when it falls, rippling outward from
// the ones place. New places and separators slide in as the number widens,
// and the whole row reflows on a spring. Formats through Intl: currency,
// percent, plain or compact.
// The glyphs are aria-hidden; screen readers get the full formatted value.
// Digits always read left to right, in RTL too.

import { useRef } from "react";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";

import { cn } from "@/lib/cn";

export type MorphNumberFormat = "currency" | "decimal" | "percent" | "compact";

export type MorphNumberProps = {
  value?: number;
  format?: MorphNumberFormat;
  currency?: string;
  /** Fraction digits; defaults depend on the format. */
  decimals?: number;
  locale?: string;
  /** How lively the digits land, 0 (none) to 100. */
  bounce?: number;
  /** Delay between places as the change ripples outward, in ms. */
  stagger?: number;
  className?: string;
};

type Token = { key: string; ch: string; digit: boolean; place: number };

/** Turn a formatted number into tokens keyed by their place, so the same place keeps its key. */
function tokenize(parts: Intl.NumberFormatPart[]): Token[] {
  const intDigits = parts.filter((p) => p.type === "integer").reduce((n, p) => n + p.value.length, 0);
  let intSeen = 0;
  let frac = 0;
  let before = 0;
  let after = 0;
  let pastNumber = false;
  const out: Token[] = [];
  for (const p of parts) {
    if (p.type === "integer") {
      pastNumber = true;
      for (const ch of p.value) {
        const place = intDigits - 1 - intSeen++;
        out.push({ key: `i${place}`, ch, digit: true, place });
      }
    } else if (p.type === "group") {
      out.push({ key: `g${intDigits - intSeen}`, ch: p.value, digit: false, place: intDigits - intSeen });
    } else if (p.type === "decimal") {
      out.push({ key: "dot", ch: p.value, digit: false, place: -0.5 });
    } else if (p.type === "fraction") {
      for (const ch of p.value) {
        frac += 1;
        out.push({ key: `f${frac}`, ch, digit: true, place: -frac });
      }
    } else {
      // Currency, percent, minus, compact suffix and spaces: keyed by side and order.
      for (const ch of p.value) out.push({ key: pastNumber ? `a${after++}` : `b${before++}`, ch, digit: false, place: 0 });
    }
  }
  return out;
}

function formatter(format: MorphNumberFormat, currency: string, decimals: number | undefined, locale: string) {
  switch (format) {
    case "currency":
      return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: decimals ?? 2, maximumFractionDigits: decimals ?? 2 });
    case "percent":
      return new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: decimals ?? 1, maximumFractionDigits: decimals ?? 1 });
    case "compact":
      return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: decimals ?? 1 });
    default:
      return new Intl.NumberFormat(locale, { minimumFractionDigits: decimals ?? 0, maximumFractionDigits: decimals ?? 0 });
  }
}

export function MorphNumber({ value = 12480.5, format = "currency", currency = "USD", decimals, locale = "en-US", bounce = 25, stagger = 30, className }: MorphNumberProps) {
  const reduced = useReducedMotion();
  const fmt = formatter(format, currency, decimals, locale);
  const text = fmt.format(value);
  const tokens = tokenize(fmt.formatToParts(value));

  // Direction of travel: digits roll up when the value rises.
  const prev = useRef(value);
  const dir = useRef(1);
  if (prev.current !== value) {
    dir.current = value > prev.current ? 1 : -1;
    prev.current = value;
  }
  const up = dir.current;
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 28 - bounce * 0.16 };
  const minPlace = Math.min(0, ...tokens.map((t) => t.place));

  return (
    <span className={cn("inline-flex items-baseline", className)}>
      <span className="sr-only">{text}</span>
      <motion.span layout transition={spring} dir="ltr" aria-hidden className="inline-flex items-baseline tabular-nums leading-[1.15]">
        <AnimatePresence mode="popLayout" initial={false}>
          {tokens.map((t) => {
            // Ripple outward from the smallest place.
            const delay = reduced ? 0 : ((t.place - minPlace) * stagger) / 1000;
            return (
              <motion.span
                key={t.key}
                layout="position"
                className="relative inline-flex overflow-hidden"
                initial={{ opacity: 0, scale: 0.6, filter: "blur(4px)" }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, scale: 0.6, filter: "blur(4px)" }}
                transition={spring}
              >
                {t.digit ? (
                  <AnimatePresence mode="popLayout" initial={false} custom={up}>
                    <motion.span
                      key={t.ch}
                      custom={up}
                      className="inline-block"
                      variants={{
                        from: (d: number) => ({ y: d > 0 ? "100%" : "-100%", opacity: 0 }),
                        here: { y: "0%", opacity: 1 },
                        gone: (d: number) => ({ y: d > 0 ? "-100%" : "100%", opacity: 0 }),
                      }}
                      initial="from"
                      animate="here"
                      exit="gone"
                      transition={{ ...spring, delay }}
                    >
                      {t.ch}
                    </motion.span>
                  </AnimatePresence>
                ) : (
                  <span className="inline-block whitespace-pre">{t.ch}</span>
                )}
              </motion.span>
            );
          })}
        </AnimatePresence>
      </motion.span>
    </span>
  );
}
