// Morph toolbar: a compact text toolbar whose buttons open their options
// inside the same surface. Pressing Font, Colour, Align or Link reshapes the
// bar into that panel (size and corners on one spring) while the button's
// icon flies into the panel's header; Back or Escape folds it into the bar
// again. Choices apply at once and the bar remembers them.
// The bar is a role="toolbar" with roving focus (arrow keys, Home, End);
// opening a panel focuses its first control and closing returns focus to the
// button that opened it. Options are radio groups; the link field is a real
// input. Logical spacing and keys mirror in RTL.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";
import { ArrowLeft, Check, Link, Palette, TextAlignCenter, TextAlignEnd, TextAlignStart, Type, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type ToolbarFont = "sans" | "serif" | "mono" | "rounded";
export type ToolbarAlign = "start" | "center" | "end";
export type ToolbarState = { font: ToolbarFont; color: string; align: ToolbarAlign; link: string };

export type MorphToolbarProps = {
  value?: ToolbarState;
  defaultValue?: ToolbarState;
  onChange?: (value: ToolbarState) => void;
  /** How lively the surface reshapes, 0 (none) to 100. */
  bounce?: number;
  /** Corner radius in px of the bar and its panels. */
  corner?: number;
  /** Show text labels beside the toolbar icons. */
  labels?: boolean;
  className?: string;
};

export const TOOLBAR_FONTS: Record<ToolbarFont, { label: string; family: string }> = {
  sans: { label: "Sans", family: "var(--font-sans, ui-sans-serif, system-ui)" },
  serif: { label: "Serif", family: "ui-serif, Georgia, serif" },
  mono: { label: "Mono", family: "ui-monospace, SFMono-Regular, Menlo, monospace" },
  rounded: { label: "Rounded", family: "ui-rounded, 'SF Pro Rounded', system-ui, sans-serif" },
};
const COLORS: { name: string; value: string }[] = [
  { name: "Ink", value: "var(--foreground)" },
  { name: "Blue", value: "var(--chart-1)" },
  { name: "Teal", value: "var(--chart-2)" },
  { name: "Amber", value: "var(--chart-3)" },
  { name: "Pink", value: "var(--chart-4)" },
  { name: "Coral", value: "var(--chart-5)" },
];
const ALIGNS: { id: ToolbarAlign; label: string; icon: LucideIcon }[] = [
  { id: "start", label: "Align start", icon: TextAlignStart },
  { id: "center", label: "Align centre", icon: TextAlignCenter },
  { id: "end", label: "Align end", icon: TextAlignEnd },
];

type Mode = "font" | "color" | "align" | "link";
const TOOLS: { id: Mode; label: string; icon: LucideIcon }[] = [
  { id: "font", label: "Font", icon: Type },
  { id: "color", label: "Colour", icon: Palette },
  { id: "align", label: "Align", icon: TextAlignStart },
  { id: "link", label: "Link", icon: Link },
];

const DEFAULT: ToolbarState = { font: "sans", color: "var(--foreground)", align: "start", link: "" };

export function MorphToolbar({ value: controlled, defaultValue = DEFAULT, onChange, bounce = 25, corner = 16, labels = false, className }: MorphToolbarProps) {
  const [inner, setInner] = useState(defaultValue);
  const state = controlled ?? inner;
  const [mode, setMode] = useState<Mode | null>(null);
  const [draft, setDraft] = useState(state.link);
  const reduced = useReducedMotion();
  const group = useId();
  const tools = useRef<(HTMLButtonElement | null)[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const lastTool = useRef<number | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 - bounce * 0.2 };
  const fade = { initial: { opacity: 0, filter: "blur(4px)" }, animate: { opacity: 1, filter: "blur(0px)" }, exit: { opacity: 0, filter: "blur(4px)" }, transition: { duration: reduced ? 0 : 0.16 } };

  const update = (patch: Partial<ToolbarState>) => {
    const next = { ...state, ...patch };
    setInner(next);
    onChange?.(next);
  };
  const open = (m: Mode, i: number) => {
    lastTool.current = i;
    setFocusIndex(i);
    if (m === "link") setDraft(state.link);
    setMode(m);
  };
  const close = () => setMode(null);

  useEffect(() => {
    if (mode) {
      // First checked option, else the first control in the panel.
      const p = panel.current;
      (p?.querySelector<HTMLElement>("[aria-checked='true']") ?? p?.querySelector<HTMLElement>("input, [role='radio']"))?.focus();
    } else if (lastTool.current !== null) {
      tools.current[lastTool.current]?.focus();
      lastTool.current = null;
    }
  }, [mode]);

  const roving = (e: React.KeyboardEvent, count: number, current: number, focus: (i: number) => void) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const map: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 };
    let next: number | null = null;
    if (e.key in map) next = (current + map[e.key] + count) % count;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = count - 1;
    if (next === null) return;
    e.preventDefault();
    focus(next);
  };

  const option = (selected: boolean) =>
    cn(
      "relative flex min-h-10 items-center justify-center gap-2 rounded-lg px-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
      selected ? "text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
    );
  const highlight = <motion.span layoutId="pick" transition={spring} className="absolute inset-0 rounded-lg bg-muted" />;
  const radioKeys = (count: number, current: number, pick: (i: number) => void) => (e: React.KeyboardEvent<HTMLDivElement>) => {
    const box = e.currentTarget;
    roving(e, count, current, (i) => {
      pick(i);
      requestAnimationFrame(() => box.querySelectorAll<HTMLElement>("[role='radio']")[i]?.focus());
    });
  };

  const header = (m: Mode) => {
    const tool = TOOLS.find((t) => t.id === m)!;
    const Icon = tool.icon;
    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          data-back
          onClick={close}
          aria-label="Back to toolbar"
          className="flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ArrowLeft className="size-4 rtl:-scale-x-100" />
        </button>
        <motion.span layoutId={`icon-${m}`} transition={spring} className="flex text-primary">
          <Icon className="size-4" aria-hidden />
        </motion.span>
        <span className="ps-1.5 text-sm font-medium">{tool.label}</span>
      </div>
    );
  };

  const fontKeys = Object.keys(TOOLBAR_FONTS) as ToolbarFont[];
  const colorIndex = Math.max(0, COLORS.findIndex((c) => c.value === state.color));
  const alignIndex = ALIGNS.findIndex((a) => a.id === state.align);

  return (
    <LayoutGroup id={group}>
      <motion.div
        layout
        transition={spring}
        style={{ borderRadius: corner }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && mode) {
            e.stopPropagation();
            close();
          }
        }}
        className={cn("overflow-hidden border bg-popover shadow-raised", className)}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {mode === null ? (
            <motion.div key="bar" layout="position" role="toolbar" aria-label="Text formatting" className="flex items-center gap-0.5 p-1" {...fade}>
              {TOOLS.map((t, i) => {
                const Icon = t.icon;
                const AlignIcon = ALIGNS[Math.max(0, alignIndex)].icon;
                return (
                  <button
                    key={t.id}
                    ref={(el) => {
                      tools.current[i] = el;
                    }}
                    type="button"
                    tabIndex={i === focusIndex ? 0 : -1}
                    aria-haspopup="true"
                    aria-label={labels ? undefined : t.label}
                    onClick={() => open(t.id, i)}
                    onFocus={() => setFocusIndex(i)}
                    onKeyDown={(e) => roving(e, TOOLS.length, i, (j) => tools.current[j]?.focus())}
                    className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <motion.span layoutId={`icon-${t.id}`} transition={spring} className="flex">
                      {t.id === "color" ? (
                        <span className="relative flex">
                          <Icon className="size-4" aria-hidden />
                          <span className="absolute -bottom-1 inset-x-0 h-0.5 rounded-full" style={{ background: state.color }} />
                        </span>
                      ) : t.id === "align" ? (
                        <AlignIcon className="size-4" aria-hidden />
                      ) : (
                        <Icon className={cn("size-4", t.id === "link" && state.link && "text-primary")} aria-hidden />
                      )}
                    </motion.span>
                    {labels && <span>{t.label}</span>}
                  </button>
                );
              })}
            </motion.div>
          ) : (
            <motion.div key={mode} ref={panel} layout="position" role="group" aria-label={TOOLS.find((t) => t.id === mode)?.label} className="flex w-64 flex-col gap-1 p-1" {...fade}>
              {header(mode)}
              {mode === "font" && (
                <div role="radiogroup" aria-label="Font" className="grid grid-cols-2 gap-1" onKeyDown={radioKeys(fontKeys.length, fontKeys.indexOf(state.font), (i) => update({ font: fontKeys[i] }))}>
                  {fontKeys.map((f) => (
                    <button key={f} type="button" role="radio" aria-checked={state.font === f} tabIndex={state.font === f ? 0 : -1} onClick={() => update({ font: f })} className={option(state.font === f)}>
                      {state.font === f && highlight}
                      <span className="relative text-base" style={{ fontFamily: TOOLBAR_FONTS[f].family }}>
                        Aa
                      </span>
                      <span className="relative text-xs">{TOOLBAR_FONTS[f].label}</span>
                    </button>
                  ))}
                </div>
              )}
              {mode === "color" && (
                <div role="radiogroup" aria-label="Text colour" className="grid grid-cols-6 gap-1 px-1 pb-1" onKeyDown={radioKeys(COLORS.length, colorIndex, (i) => update({ color: COLORS[i].value }))}>
                  {COLORS.map((c) => {
                    const on = state.color === c.value;
                    return (
                      <button
                        key={c.name}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={c.name}
                        tabIndex={on ? 0 : -1}
                        onClick={() => update({ color: c.value })}
                        className="flex size-10 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      >
                        <motion.span
                          className="flex size-7 items-center justify-center rounded-full text-background"
                          style={{ background: c.value }}
                          animate={{ scale: on ? 1.1 : 1 }}
                          whileHover={reduced ? undefined : { scale: 1.15 }}
                          transition={spring}
                        >
                          {on && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                        </motion.span>
                      </button>
                    );
                  })}
                </div>
              )}
              {mode === "align" && (
                <div role="radiogroup" aria-label="Alignment" className="grid grid-cols-3 gap-1" onKeyDown={radioKeys(ALIGNS.length, alignIndex, (i) => update({ align: ALIGNS[i].id }))}>
                  {ALIGNS.map((a) => {
                    const Icon = a.icon;
                    return (
                      <button key={a.id} type="button" role="radio" aria-checked={state.align === a.id} aria-label={a.label} tabIndex={state.align === a.id ? 0 : -1} onClick={() => update({ align: a.id })} className={option(state.align === a.id)}>
                        {state.align === a.id && highlight}
                        <Icon className="relative size-4" aria-hidden />
                      </button>
                    );
                  })}
                </div>
              )}
              {mode === "link" && (
                <form
                  className="flex items-center gap-1 pb-0.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    update({ link: draft.trim() });
                    close();
                  }}
                >
                  <input
                    type="text"
                    inputMode="url"
                    aria-label="Link address"
                    placeholder="https://example.com"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className="h-10 min-w-0 flex-1 rounded-lg border bg-background px-2.5 text-sm outline-none placeholder:text-muted-foreground/70 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  />
                  <button type="submit" className="h-10 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    Apply
                  </button>
                </form>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </LayoutGroup>
  );
}
