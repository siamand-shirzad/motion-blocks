// Jelly tabs: a segmented tab list whose highlight pill slides to the chosen
// tab and wobbles like jelly on the way: it stretches along the direction of
// travel and squashes vertically, then settles. The further it travels, the
// more it wobbles. A real ARIA tablist: arrow keys move between tabs (mirrored
// in RTL), Home/End jump to the ends, and the selection follows focus.

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { animate, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type JellyTab = { id: string; label: string };

export type JellyTabsProps = {
  tabs?: JellyTab[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** How much the pill stretches in flight, 0 (rigid) to 100. */
  wobble?: number;
  /** Spring liveliness for the slide, 0 to 100. */
  bounce?: number;
  /** Corner radius of the track in px (the pill follows it). */
  corner?: number;
  label?: string;
  className?: string;
};

const DEFAULT_TABS: JellyTab[] = [
  { id: "overview", label: "Overview" },
  { id: "activity", label: "Activity" },
  { id: "billing", label: "Billing" },
  { id: "team", label: "Team" },
];

export function JellyTabs({
  tabs = DEFAULT_TABS,
  value: controlled,
  defaultValue,
  onChange,
  wobble = 60,
  bounce = 40,
  corner = 14,
  label = "Sections",
  className,
}: JellyTabsProps) {
  const [inner, setInner] = useState(defaultValue ?? tabs[0]?.id);
  const value = controlled ?? inner;
  const index = Math.max(0, tabs.findIndex((t) => t.id === value));

  const list = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const blob = useRef<HTMLSpanElement>(null);
  const [rect, setRect] = useState<{ x: number; w: number } | null>(null);
  const lastX = useRef<number | null>(null);

  // Measure the active tab; re-measure when the list resizes (fonts, container).
  useLayoutEffect(() => {
    const measure = () => {
      const b = buttons.current[index];
      if (b) setRect({ x: b.offsetLeft, w: b.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (list.current) ro.observe(list.current);
    return () => ro.disconnect();
  }, [index, tabs]);

  // The wobble: a quick stretch-and-squash scaled by distance travelled.
  useEffect(() => {
    if (!rect) return;
    const from = lastX.current;
    lastX.current = rect.x;
    if (from === null || from === rect.x || !blob.current) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reach = Math.min(1, Math.abs(rect.x - from) / 140);
    const s = (wobble / 100) * 0.45 * reach;
    blob.current.style.transformOrigin = rect.x > from ? "left center" : "right center";
    const controls = animate(
      blob.current,
      { scaleX: [1, 1 + s, 1 - s * 0.25, 1], scaleY: [1, 1 - s * 0.5, 1 + s * 0.15, 1] },
      { duration: 0.55, times: [0, 0.3, 0.65, 1], ease: "easeOut" },
    );
    return () => controls.stop();
  }, [rect, wobble]);

  const select = (i: number) => {
    const t = tabs[i];
    if (!t) return;
    setInner(t.id);
    onChange?.(t.id);
    buttons.current[i]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const next = rtl ? "ArrowLeft" : "ArrowRight";
    const prev = rtl ? "ArrowRight" : "ArrowLeft";
    let i: number | null = null;
    if (e.key === next) i = (index + 1) % tabs.length;
    else if (e.key === prev) i = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") i = 0;
    else if (e.key === "End") i = tabs.length - 1;
    if (i === null) return;
    e.preventDefault();
    select(i);
  };

  return (
    <div
      ref={list}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      style={{ borderRadius: corner }}
      className={cn("relative inline-flex items-stretch gap-0.5 bg-muted p-1", className)}
    >
      {rect && (
        <motion.span
          aria-hidden
          className="absolute inset-y-1 left-0"
          initial={false}
          animate={{ x: rect.x, width: rect.w }}
          transition={{ type: "spring", bounce: bounce / 200, visualDuration: 0.38 }}
        >
          <span
            ref={blob}
            style={{ borderRadius: Math.max(0, corner - 4) }}
            className="block size-full bg-card shadow-raised"
          />
        </motion.span>
      )}
      {tabs.map((t, i) => {
        const active = i === index;
        return (
          <button
            key={t.id}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => select(i)}
            style={{ borderRadius: Math.max(0, corner - 4) }}
            className={cn(
              "relative z-10 min-h-10 select-none px-4 text-sm font-medium transition-colors duration-200",
              "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
