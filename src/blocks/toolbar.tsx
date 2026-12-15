// Toolbar: the tool palette of a design app. Pick a tool and a raised tile
// slides under it (shared layout) while the icon gives a little press bounce;
// hovering or focusing a tool floats a tooltip with its name and shortcut key,
// and the tooltip glides from tool to tool instead of blinking out and in.
// Groups are split by hairlines. Single-letter shortcuts (V, H, F…) pick a tool
// while focus is inside the bar, or anywhere on the page with `globalShortcuts`.
// Accessibility: role="toolbar" with aria-orientation; tools are role="radio"
// in a radiogroup with roving tabindex; arrow keys along the bar (mirrored in
// RTL when horizontal), Home and End.

import { useEffect, useId, useRef, useState, type ComponentType, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type Tool = { id: string; label: string; icon: ComponentType<{ className?: string }>; shortcut?: string; group?: number };

export type ToolbarProps = {
  tools?: Tool[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  label?: string;
  orientation?: "horizontal" | "vertical";
  /** Listen for the shortcut keys anywhere on the page. */
  globalShortcuts?: boolean;
  /** How lively the tile moves, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

export function Toolbar({
  tools = [],
  value: controlled,
  defaultValue,
  onChange,
  label = "Tools",
  orientation = "horizontal",
  globalShortcuts = false,
  bounce = 30,
  className,
}: ToolbarProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [inner, setInner] = useState(defaultValue ?? tools[0]?.id);
  const value = controlled ?? inner;
  const [tip, setTip] = useState<number | null>(null);
  const [kick, setKick] = useState(0);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const vertical = orientation === "vertical";
  const spring = { type: "spring", stiffness: 520, damping: 36 - bounce * 0.22 } as const;

  const live = useRef({ tools, select: (_: string) => {} });
  const select = (id: string) => {
    setInner(id);
    setKick((k) => k + 1);
    onChange?.(id);
  };
  live.current = { tools, select };

  const byShortcut = (key: string) => live.current.tools.find((t) => t.shortcut?.toLowerCase() === key.toLowerCase());

  useEffect(() => {
    if (!globalShortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, [contenteditable=true]")) return;
      const hit = byShortcut(e.key);
      if (hit) live.current.select(hit.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [globalShortcuts]);

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const at = tools.findIndex((t) => t.id === value);
    const last = tools.length - 1;
    const next = vertical ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
    const prev = vertical ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
    let n = -1;
    if (e.key === next) n = at === last ? 0 : at + 1;
    else if (e.key === prev) n = at <= 0 ? last : at - 1;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = last;
    else if (!globalShortcuts && e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      const hit = byShortcut(e.key);
      if (hit) n = tools.indexOf(hit);
    }
    if (n < 0) return;
    e.preventDefault();
    select(tools[n].id);
    btns.current[n]?.focus();
    setTip(n);
  };

  return (
    <div
      role="toolbar"
      aria-label={label}
      aria-orientation={orientation}
      onKeyDown={onKey}
      onPointerLeave={() => setTip(null)}
      className={cn("relative inline-flex items-center gap-0.5 rounded-2xl border bg-card p-1.5 shadow-raised", vertical && "flex-col", className)}
    >
      <div role="radiogroup" aria-label={label} className={cn("contents")}>
        {tools.map((t, i) => {
          const on = t.id === value;
          const Icon = t.icon;
          const split = i > 0 && (t.group ?? 0) !== (tools[i - 1].group ?? 0);
          return (
            <div key={t.id} className={cn("relative flex items-center", vertical && "flex-col")}>
              {split && <span aria-hidden className={cn("bg-border", vertical ? "mb-1 h-px w-6" : "me-1 h-6 w-px")} />}
              <button
                ref={(el) => {
                  btns.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={t.label}
                aria-keyshortcuts={t.shortcut}
                tabIndex={on ? 0 : -1}
                onClick={() => select(t.id)}
                onPointerEnter={() => setTip(i)}
                onFocus={() => setTip(i)}
                onBlur={() => setTip((v) => (v === i ? null : v))}
                className={cn(
                  "relative flex size-10 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  on ? "text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {on && <motion.span layoutId={`${uid}-tile`} transition={spring} className="absolute inset-0 rounded-xl bg-primary shadow-card" />}
                <motion.span
                  key={on ? `on-${kick}` : "off"}
                  initial={on ? { scale: 0.75, rotate: -8 } : false}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 600, damping: 14 }}
                  className="relative inline-flex"
                >
                  <Icon className="size-[18px]" />
                </motion.span>
              </button>
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {tip !== null && tools[tip] && (
          <ToolTip key="tip" tool={tools[tip]} index={tip} btns={btns.current} vertical={vertical} />
        )}
      </AnimatePresence>
    </div>
  );
}

function ToolTip({ tool, index, btns, vertical }: { tool: Tool; index: number; btns: (HTMLButtonElement | null)[]; vertical: boolean }) {
  const el = btns[index];
  const parent = el?.closest("[role=toolbar]") as HTMLElement | null;
  if (!el || !parent) return null;
  const b = el.getBoundingClientRect();
  const p = parent.getBoundingClientRect();
  const x = vertical ? b.right - p.left + 10 : b.left - p.left + b.width / 2;
  const y = vertical ? b.top - p.top + b.height / 2 : -10;
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 z-20"
      initial={{ opacity: 0, x, y, scale: 0.9 }}
      animate={{ opacity: 1, x, y, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1 } }}
      transition={{ type: "spring", stiffness: 520, damping: 38 }}
    >
      <div className={cn("flex items-center gap-1.5 rounded-lg bg-foreground px-2 py-1 text-[11px] font-medium whitespace-nowrap text-background", vertical ? "-translate-y-1/2" : "-translate-x-1/2 -translate-y-full")}>
        {tool.label}
        {tool.shortcut && <kbd className="rounded bg-background/20 px-1 font-sans text-[10px] uppercase">{tool.shortcut}</kbd>}
      </div>
    </motion.div>
  );
}
