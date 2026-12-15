// Format bar: the formatting toggles of a text editor. Each style button
// (bold, italic, underline, strikethrough, code) presses in like a key and, when
// on, a tinted chip swells out from its centre; turning it off sinks the chip
// back. The alignment group is exclusive, so its chip slides between options
// The alignment button cycles start → centre → end, its icon sliding to the
// next. "Clear" switches every style off in a quick cascade.
// Accessibility: role="toolbar" with roving tabindex (← → mirrored in RTL,
// Home End). Style buttons are toggle buttons with aria-pressed; the alignment
// button names its current alignment. ⌘/Ctrl+B, I, U toggle while focus is inside the bar or the text.

import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Code, Link, RemoveFormatting, TextAlignCenter, TextAlignEnd, TextAlignStart } from "lucide-react";

import { cn } from "@/lib/cn";

export type FormatStyle = "bold" | "italic" | "underline" | "strike" | "code";
export type FormatAlign = "start" | "center" | "end";
export type FormatState = { styles: FormatStyle[]; align: FormatAlign };

export type FormatBarProps = {
  value?: FormatState;
  defaultValue?: FormatState;
  onChange?: (value: FormatState) => void;
  /** Button size. */
  density?: "compact" | "comfortable";
  /** Show the link button. */
  showLink?: boolean;
  onLink?: () => void;
  /** How lively buttons press and chips swell, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const STYLES: { id: FormatStyle; label: string; key?: string; glyph: ReactNode }[] = [
  { id: "bold", label: "Bold", key: "b", glyph: <span className="text-[15px] font-bold">B</span> },
  { id: "italic", label: "Italic", key: "i", glyph: <span className="font-serif text-[16px] italic">I</span> },
  { id: "underline", label: "Underline", key: "u", glyph: <span className="text-[15px] underline underline-offset-2">U</span> },
  { id: "strike", label: "Strikethrough", glyph: <span className="text-[15px] line-through">S</span> },
  { id: "code", label: "Code", glyph: <Code className="size-4" /> },
];

const ALIGNS: { id: FormatAlign; label: string; icon: typeof TextAlignStart }[] = [
  { id: "start", label: "Align start", icon: TextAlignStart },
  { id: "center", label: "Align centre", icon: TextAlignCenter },
  { id: "end", label: "Align end", icon: TextAlignEnd },
];

/** Handle ⌘/Ctrl+B, I and U on any element; returns true when it toggled a style. */
export function formatShortcut(e: { key: string; metaKey: boolean; ctrlKey: boolean; preventDefault: () => void }, toggle: (s: FormatStyle) => void) {
  if (!(e.metaKey || e.ctrlKey)) return false;
  const hit = STYLES.find((s) => s.key === e.key.toLowerCase());
  if (!hit) return false;
  e.preventDefault();
  toggle(hit.id);
  return true;
}

export function FormatBar({
  value: controlled,
  defaultValue = { styles: ["bold"], align: "start" },
  onChange,
  density = "comfortable",
  showLink = false,
  onLink,
  bounce = 40,
  className,
}: FormatBarProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [focus, setFocus] = useState(0);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const size = density === "compact" ? "size-9" : "size-10";
  const swell = { type: "spring", stiffness: 600, damping: 30 - bounce * 0.16 } as const;

  const commit = (next: FormatState) => {
    setInner(next);
    onChange?.(next);
  };
  const toggle = (s: FormatStyle) => commit({ ...value, styles: value.styles.includes(s) ? value.styles.filter((x) => x !== s) : [...value.styles, s] });

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (formatShortcut(e, toggle)) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const list = btns.current.filter(Boolean) as HTMLButtonElement[];
    const last = list.length - 1;
    let n = -1;
    if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) n = focus >= last ? 0 : focus + 1;
    else if (e.key === (rtl ? "ArrowRight" : "ArrowLeft")) n = focus <= 0 ? last : focus - 1;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = last;
    if (n < 0) return;
    e.preventDefault();
    setFocus(n);
    list[n]?.focus();
  };

  let slot = -1;
  const btn = (node: ReactNode, props: { label: string; pressed?: boolean; role?: string; checked?: boolean; onClick: () => void; shortcut?: string }) => {
    slot += 1;
    const i = slot;
    return (
      <motion.button
        key={props.label}
        ref={(el) => {
          btns.current[i] = el;
        }}
        type="button"
        role={props.role}
        aria-label={props.label}
        aria-pressed={props.role ? undefined : props.pressed}
        aria-checked={props.role ? props.checked : undefined}
        aria-keyshortcuts={props.shortcut}
        title={props.label}
        tabIndex={i === focus ? 0 : -1}
        onFocus={() => setFocus(i)}
        onClick={props.onClick}
        whileTap={{ scale: 0.86, y: 1 }}
        transition={swell}
        className={cn(
          "relative flex items-center justify-center rounded-[10px] transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          size,
          props.pressed || props.checked ? "text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        {node}
      </motion.button>
    );
  };

  const clear = () => commit({ ...value, styles: [] });

  return (
    <div role="toolbar" aria-label="Text formatting" onKeyDown={onKey} className={cn("inline-flex items-center gap-0.5 rounded-2xl border bg-card p-1 shadow-raised", className)}>
      {STYLES.map((s, k) => {
        const on = value.styles.includes(s.id);
        return btn(
          <>
            <AnimatePresence>
              {on && (
                <motion.span
                  key="chip"
                  className="absolute inset-0 rounded-[10px] bg-accent"
                  initial={{ scale: 0.3, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1, transition: swell }}
                  exit={{ scale: 0.3, opacity: 0, transition: { duration: 0.14, delay: k * 0.03 } }}
                />
              )}
            </AnimatePresence>
            <span className="relative inline-flex">{s.glyph}</span>
          </>,
          { label: s.label, pressed: on, onClick: () => toggle(s.id), shortcut: s.key ? `Control+${s.key.toUpperCase()}` : undefined },
        );
      })}
      {showLink && btn(<Link className="size-4" />, { label: "Add link", onClick: () => onLink?.() })}
      <span aria-hidden className="mx-1 h-6 w-px bg-border" />
      {(() => {
        const at = Math.max(0, ALIGNS.findIndex((a) => a.id === value.align));
        const a = ALIGNS[at];
        const Icon = a.icon;
        const next = ALIGNS[(at + 1) % ALIGNS.length];
        return btn(
          <span className="relative flex size-4 overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={a.id}
                className="inline-flex"
                initial={{ y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -14, opacity: 0 }}
                transition={swell}
              >
                <Icon className="size-4" />
              </motion.span>
            </AnimatePresence>
          </span>,
          { label: `${a.label} (press for ${next.label.toLowerCase().replace("align ", "")})`, onClick: () => commit({ ...value, align: next.id }) },
        );
      })()}
      <span aria-hidden className="mx-1 h-6 w-px bg-border" />
      {btn(<RemoveFormatting className="size-4" />, { label: "Clear formatting", onClick: clear })}
    </div>
  );
}
