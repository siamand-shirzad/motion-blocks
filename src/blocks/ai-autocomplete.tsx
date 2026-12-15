// AI autocomplete: a text field that offers to finish your sentence. Pause
// while typing and, after a short "thinking" shimmer, a ghost suggestion
// unfurls after the caret word by word. Press Tab (or → at the end) to accept:
// the ghost words solidify into your text. Keep typing the same letters and the
// suggestion is consumed as you go; type something else or press Escape and it
// dissolves. Suggestions come from a local `suggest` function (no network); the
// default one completes common email phrases.
// Accessibility: a real <textarea>; while a suggestion shows, its text is
// announced in a polite live region with the hint "Tab to accept". Tab only
// accepts when a suggestion is visible, otherwise it moves focus as usual.

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Sparkles } from "lucide-react";

import { cn } from "@/lib/cn";

export type AiAutocompleteProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Returns the rest of the sentence for this text, or "" for none. */
  suggest?: (text: string) => string;
  /** Pause after typing before a suggestion appears, in ms. */
  delay?: number;
  /** Delay between ghost words as they unfurl, in ms. */
  wordStagger?: number;
  /** Show a shimmer while "thinking". */
  shimmer?: boolean;
  label?: string;
  placeholder?: string;
  className?: string;
};

const PHRASES = [
  "Hi Sam, hope your week is going well.",
  "Thanks for the quick turnaround on the proposal.",
  "Thanks so much for taking the time to meet yesterday.",
  "Could we move our call to Thursday afternoon?",
  "Could you share the latest numbers before Friday?",
  "I'll send over the revised deck by end of day.",
  "I've attached the signed contract for your records.",
  "Let me know if you have any questions.",
  "Looking forward to working together on this.",
  "Just following up on my last email about the launch plan.",
  "Happy to jump on a quick call if that's easier.",
  "Best regards, Jordan",
];

/** Finish the current sentence from a list of known phrases. */
export function phraseSuggest(text: string, phrases = PHRASES) {
  const tail = text.split(/(?<=[.!?\n])\s*/).pop() ?? "";
  const frag = tail.replace(/^\s+/, "");
  if (frag.length < 2) return "";
  const hit = phrases.find((p) => p.toLowerCase().startsWith(frag.toLowerCase()) && p.length > frag.length);
  return hit ? hit.slice(frag.length) : "";
}

export function AiAutocomplete({
  value: controlled,
  defaultValue = "",
  onChange,
  suggest = phraseSuggest,
  delay = 450,
  wordStagger = 45,
  shimmer = true,
  label = "Message",
  placeholder = "Start typing… try “Thanks for” or “Could we”",
  className,
}: AiAutocompleteProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [ghost, setGhost] = useState("");
  const [thinking, setThinking] = useState(false);
  const [accepted, setAccepted] = useState<{ from: number; to: number; n: number } | null>(null);
  const [atEnd, setAtEnd] = useState(true);
  const area = useRef<HTMLTextAreaElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const dismissed = useRef<string | null>(null); // text whose suggestion was turned down

  const set = (v: string) => {
    setInner(v);
    onChange?.(v);
  };

  // Ask for a suggestion after a pause, only with the caret at the end.
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (!atEnd || !value.trim()) {
      setThinking(false);
      return;
    }
    if (ghost || dismissed.current === value) return;
    const next = suggest(value);
    if (!next) {
      setThinking(false);
      return;
    }
    setThinking(true);
    timer.current = window.setTimeout(() => {
      setThinking(false);
      setGhost(next);
    }, delay);
    return () => window.clearTimeout(timer.current);
  }, [value, atEnd, ghost, delay, suggest]);

  // Grow with the text; the mirror decides the height.
  useLayoutEffect(() => {
    if (area.current && mirror.current) area.current.style.height = `${Math.max(88, mirror.current.offsetHeight)}px`;
  }, [value, ghost]);

  const onInput = (next: string) => {
    // Typing the suggestion's own letters consumes it instead of discarding it.
    if (ghost && next.startsWith(value) && next.length > value.length) {
      const typed = next.slice(value.length);
      if (ghost.toLowerCase().startsWith(typed.toLowerCase())) setGhost(ghost.slice(typed.length));
      else setGhost("");
    } else setGhost("");
    setAccepted(null);
    set(next);
  };

  const accept = () => {
    const from = value.length;
    const next = value + ghost;
    setAccepted({ from, to: next.length, n: (accepted?.n ?? 0) + 1 });
    setGhost("");
    set(next);
    requestAnimationFrame(() => {
      area.current?.setSelectionRange(next.length, next.length);
    });
  };

  const words = ghost.match(/\s*\S+/g) ?? [];
  const shared = "whitespace-pre-wrap break-words px-3.5 py-3 text-[15px] leading-6";

  return (
    <div className={cn("relative w-full max-w-80", className)}>
      <div className="relative rounded-2xl border bg-card shadow-card transition-shadow focus-within:ring-[3px] focus-within:ring-ring/50">
        {/* Mirror: same text, plus the ghost, drawn under the transparent textarea. */}
        <div ref={mirror} aria-hidden className={cn(shared, "pointer-events-none absolute inset-x-0 top-0 min-h-[88px] text-foreground")}>
          {accepted && accepted.to <= value.length ? (
            <>
              {value.slice(0, accepted.from)}
              <motion.span key={accepted.n} initial={{ backgroundColor: "color-mix(in oklch, var(--primary) 22%, transparent)" }} animate={{ backgroundColor: "color-mix(in oklch, var(--primary) 0%, transparent)" }} transition={{ duration: 1.1 }} className="rounded-sm">
                {value.slice(accepted.from, accepted.to)}
              </motion.span>
              {value.slice(accepted.to)}
            </>
          ) : (
            value
          )}
          <AnimatePresence>
            {words.map((w, i) => (
              <motion.span
                key={`${value.length}-${i}-${w}`}
                className="text-muted-foreground/70"
                initial={{ opacity: 0, filter: "blur(4px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                transition={{ duration: 0.25, delay: (i * wordStagger) / 1000 }}
              >
                {w}
              </motion.span>
            ))}
          </AnimatePresence>
          {ghost && (
            <motion.kbd
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: (words.length * wordStagger) / 1000 + 0.05 }}
              className="ms-1.5 inline-flex h-5 items-center rounded-md border bg-muted px-1.5 align-[1px] font-sans text-[10px] text-muted-foreground"
            >
              Tab
            </motion.kbd>
          )}
          {"​"}
        </div>
        <textarea
          ref={area}
          aria-label={label}
          aria-describedby={`${uid}-hint`}
          value={value}
          placeholder={placeholder}
          spellCheck={false}
          onChange={(e) => onInput(e.target.value)}
          onSelect={(e) => {
            const t = e.currentTarget;
            const end = t.selectionStart === t.value.length && t.selectionEnd === t.value.length;
            setAtEnd(end);
            if (!end && ghost) {
              dismissed.current = t.value;
              setGhost("");
            }
          }}
          onKeyDown={(e) => {
            if (!ghost) return;
            const t = e.currentTarget;
            if (e.key === "Tab" && !e.shiftKey) {
              e.preventDefault();
              accept();
            } else if (e.key === "ArrowRight" && t.selectionStart === t.value.length) {
              e.preventDefault();
              accept();
            } else if (e.key === "Escape") {
              e.preventDefault();
              dismissed.current = value;
              setGhost("");
            }
          }}
          onBlur={() => {
            if (ghost) dismissed.current = value;
            setGhost("");
          }}
          className={cn(shared, "relative block w-full resize-none overflow-hidden rounded-2xl bg-transparent text-transparent caret-foreground outline-none placeholder:text-muted-foreground selection:bg-primary/25 selection:text-foreground")}
        />
        <div className="flex h-8 items-center gap-1.5 border-t px-3.5 text-[11px] text-muted-foreground">
          <motion.span animate={thinking && shimmer ? { rotate: [0, 18, -12, 0], scale: [1, 1.15, 1] } : { rotate: 0, scale: 1 }} transition={thinking ? { repeat: Infinity, duration: 1.1 } : { duration: 0.2 }} className={cn("inline-flex", (thinking || ghost) && "text-primary")}>
            <Sparkles className="size-3.5" />
          </motion.span>
          <span className={cn("relative", thinking && shimmer && "motion-safe:animate-pulse")}>{thinking ? "Thinking…" : ghost ? "Tab to accept · Esc to dismiss" : "Autocomplete on"}</span>
        </div>
      </div>
      <span id={`${uid}-hint`} className="sr-only" aria-live="polite">
        {ghost ? `Suggestion: ${ghost.trim()}. Press Tab to accept.` : ""}
      </span>
    </div>
  );
}
