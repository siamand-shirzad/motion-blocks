// Selection actions: select some words in a passage and a small action bubble
// springs up out of the selection, its buttons popping in one after another.
// It follows the selection as you extend it and folds away when the selection
// collapses. Highlight sweeps a marker across the words (and becomes "Remove
// highlight" when the selection is already marked), Copy flips to a tick, and
// any extra actions receive the selected text.
// Accessibility: the bubble is a role="toolbar" placed right after the text in
// the tab order, so Tab reaches it after a keyboard selection; ← → move between
// its buttons and Escape dismisses it. Highlights are real <mark> elements.

import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, Eraser, Highlighter } from "lucide-react";

import { cn } from "@/lib/cn";

export type SelectionAction = { label: string; icon: ComponentType<{ className?: string }>; onSelect: (text: string) => void };

export type SelectionActionsProps = {
  text?: string;
  /** Extra buttons after Highlight and Copy. */
  actions?: SelectionAction[];
  /** Where the bubble sits relative to the selection. */
  placement?: "above" | "below";
  /** Delay between the bubble's buttons, in ms. */
  stagger?: number;
  /** How lively the bubble springs, 0 (none) to 100. */
  bounce?: number;
  /** Ranges marked at the start, as [start, end) character offsets. */
  defaultHighlights?: [number, number][];
  className?: string;
};

type Sel = { start: number; end: number; x: number; top: number; bottom: number };

function merge(list: [number, number][]) {
  const sorted = [...list].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

function subtract(list: [number, number][], [s, e]: [number, number]) {
  const out: [number, number][] = [];
  for (const [a, b] of list) {
    if (b <= s || a >= e) out.push([a, b]);
    else {
      if (a < s) out.push([a, s]);
      if (b > e) out.push([e, b]);
    }
  }
  return out;
}

export function SelectionActions({
  text = "Good interfaces explain themselves. Every motion should answer a question the user is already asking: where did that come from, and where did it go?",
  actions = [],
  placement = "above",
  stagger = 30,
  bounce = 35,
  defaultHighlights = [],
  className,
}: SelectionActionsProps) {
  const root = useRef<HTMLDivElement>(null);
  const para = useRef<HTMLParagraphElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<Sel | null>(null);
  const [marks, setMarks] = useState<[number, number][]>(() => merge(defaultHighlights));
  const [copied, setCopied] = useState(false);
  const [rtl, setRtl] = useState(false);
  const copyTimer = useRef(0);

  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  // Watch the document selection and keep the bubble on it.
  useEffect(() => {
    let frame = 0;
    const read = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const p = para.current;
        const r = root.current;
        const s = window.getSelection();
        if (!p || !r || !s || s.rangeCount === 0) return;
        const range = s.getRangeAt(0);
        if (s.isCollapsed || !p.contains(range.commonAncestorContainer)) {
          // Keep the bubble while focus is inside it (e.g. after Tab).
          if (!bar.current?.contains(document.activeElement)) setSel(null);
          return;
        }
        const pre = document.createRange();
        pre.selectNodeContents(p);
        pre.setEnd(range.startContainer, range.startOffset);
        const start = pre.toString().length;
        const end = start + range.toString().length;
        const box = range.getBoundingClientRect();
        const rb = r.getBoundingClientRect();
        setSel({ start, end, x: box.left - rb.left + box.width / 2, top: box.top - rb.top, bottom: box.bottom - rb.top });
      });
    };
    document.addEventListener("selectionchange", read);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", read);
    };
  }, []);

  const dismiss = () => {
    window.getSelection()?.removeAllRanges();
    setSel(null);
  };
  const selected = sel ? text.slice(sel.start, sel.end) : "";
  const covered = !!sel && marks.some(([a, b]) => a <= sel.start && b >= sel.end);

  const toggleHighlight = () => {
    if (!sel) return;
    setMarks((m) => (covered ? subtract(m, [sel.start, sel.end]) : merge([...m, [sel.start, sel.end]])));
    dismiss();
  };
  const copy = () => {
    void navigator.clipboard?.writeText(selected).catch(() => {});
    setCopied(true);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => {
      setCopied(false);
      dismiss();
    }, 900);
  };

  const buttons: { label: string; icon: ComponentType<{ className?: string }>; run: () => void; done?: boolean }[] = [
    { label: covered ? "Remove highlight" : "Highlight", icon: covered ? Eraser : Highlighter, run: toggleHighlight },
    { label: copied ? "Copied" : "Copy", icon: copied ? Check : Copy, run: copy, done: copied },
    ...actions.map((a) => ({
      label: a.label,
      icon: a.icon,
      run: () => {
        a.onSelect(selected);
        dismiss();
      },
    })),
  ];

  const onBarKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const list = Array.from(bar.current?.querySelectorAll("button") ?? []);
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const fwd = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === fwd) list[(at + 1) % list.length]?.focus();
    else if (e.key === back) list[(at - 1 + list.length) % list.length]?.focus();
    else if (e.key === "Escape") {
      dismiss();
      para.current?.focus();
    } else return;
    e.preventDefault();
  };

  // Split the text into plain runs and marked runs.
  const runs: { from: number; to: number; marked: boolean }[] = [];
  let at = 0;
  for (const [a, b] of marks) {
    if (a > at) runs.push({ from: at, to: a, marked: false });
    runs.push({ from: a, to: b, marked: true });
    at = b;
  }
  if (at < text.length) runs.push({ from: at, to: text.length, marked: false });

  const spring = { type: "spring", stiffness: 520, damping: 32 - bounce * 0.18 } as const;
  const above = placement === "above";

  return (
    <div ref={root} className={cn("relative w-full max-w-80", className)} onKeyDown={(e) => e.key === "Escape" && sel && dismiss()}>
      <p ref={para} tabIndex={0} className="rounded-xl p-1 text-[15px] leading-relaxed selection:bg-primary/25 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        {runs.map((r) =>
          r.marked ? (
            <motion.mark
              key={`m${r.from}-${r.to}`}
              className="rounded-[3px] px-px text-foreground"
              style={{
                backgroundImage: "linear-gradient(color-mix(in oklch, var(--warning) 45%, transparent), color-mix(in oklch, var(--warning) 45%, transparent))",
                backgroundRepeat: "no-repeat",
                backgroundPosition: rtl ? "right" : "left",
                backgroundColor: "transparent",
              }}
              initial={{ backgroundSize: "0% 100%" }}
              animate={{ backgroundSize: "100% 100%" }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              {text.slice(r.from, r.to)}
            </motion.mark>
          ) : (
            <span key={`t${r.from}`}>{text.slice(r.from, r.to)}</span>
          ),
        )}
      </p>

      <AnimatePresence>
        {sel && (
          <motion.div
            key="bubble"
            ref={bar}
            role="toolbar"
            aria-label="Selection actions"
            onKeyDown={onBarKey}
            onPointerDown={(e) => e.preventDefault()} // keep the text selected while pressing
            className="absolute top-0 left-0 z-20"
            initial={{ x: sel.x, y: above ? sel.top : sel.bottom, opacity: 0, scale: 0.6 }}
            animate={{ x: sel.x, y: above ? sel.top : sel.bottom, opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.12 } }}
            transition={spring}
          >
            <div className={cn("flex -translate-x-1/2 items-center gap-0.5 rounded-full border bg-popover p-1 text-popover-foreground shadow-raised", above ? "-translate-y-[calc(100%+8px)]" : "translate-y-2")}>
              {buttons.map((b, i) => {
                const Icon = b.icon;
                return (
                  <motion.button
                    key={i}
                    type="button"
                    aria-label={b.label}
                    title={b.label}
                    onClick={b.run}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ ...spring, delay: 0.04 + i * (stagger / 1000) }}
                    whileTap={{ scale: 0.85 }}
                    className={cn(
                      "flex size-10 items-center justify-center rounded-full transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      b.done ? "text-success" : "text-foreground",
                    )}
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span key={b.label} initial={{ scale: 0.4, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={spring} className="inline-flex">
                        <Icon className="size-[18px]" />
                      </motion.span>
                    </AnimatePresence>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
