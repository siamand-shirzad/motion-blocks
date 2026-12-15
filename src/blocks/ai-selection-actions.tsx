// AI selection actions: highlight any words in the paragraph and a floating
// toolbar springs in over the selection with Explain / Improve / Shorten /
// Tone / Grammar. Choosing one rewrites just the selected words with a
// streaming effect (characters arrive in small bursts behind a caret) and a
// small Undo appears. The rewrites are canned and deterministic: this block is
// about the interaction, wire `onRewrite` to a real model in your app.
// Buttons ignore pointer-down so the selection survives the click. With
// reduced motion the new text appears at once.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Lightbulb, MessageCircle, Minimize2, Sparkles, Undo2, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

type ActionId = "explain" | "improve" | "shorten" | "tone" | "grammar";
const ACTIONS: { id: ActionId; label: string; icon: LucideIcon }[] = [
  { id: "explain", label: "Explain", icon: Lightbulb },
  { id: "improve", label: "Improve", icon: Sparkles },
  { id: "shorten", label: "Shorten", icon: Minimize2 },
  { id: "tone", label: "Tone", icon: MessageCircle },
  { id: "grammar", label: "Grammar", icon: Check },
];

const SAMPLE =
  "Our agent reads every incoming ticket and it's job is to recieve the request, figure out what the customer wants, and then utilize the right tool to resolve it. Their is no need to check the queue manually, because the agent will escalate anything it is not sure about to a human teammate right away.";

const swap = (s: string, pairs: [RegExp, string][]) => pairs.reduce((t, [re, to]) => t.replace(re, to), s);

/** Deterministic stand-in for a model call. */
export function fakeRewrite(action: ActionId, text: string): string {
  const t = text.trim();
  if (action === "grammar") return swap(t, [[/\bit's job\b/gi, "its job"], [/\brecieve\b/gi, "receive"], [/\bTheir is\b/g, "There is"], [/\btheir is\b/g, "there is"], [/\bteh\b/gi, "the"]]);
  if (action === "improve") {
    const out = swap(t, [[/figure out/gi, "identify"], [/utilize/gi, "use"], [/right away/gi, "immediately"], [/a human teammate/gi, "a teammate"], [/anything it is not sure about/gi, "anything uncertain"], [/need to/gi, "reason to"]]);
    return out === t ? t.replace(/\s+$/, "").replace(/[.!?]?$/, ".") : out;
  }
  if (action === "shorten") {
    const words = t.split(/\s+/);
    return words.length < 5 ? t : `${words.slice(0, Math.max(3, Math.ceil(words.length * 0.55))).join(" ").replace(/[,;:]$/, "")}…`;
  }
  if (action === "tone") return swap(t, [[/Our agent/g, "Our little helper"], [/\bresolve\b/gi, "sort out"], [/escalate/gi, "pass along"], [/\bis not\b/gi, "isn't"], [/\bit is\b/gi, "it's"], [/ticket/gi, "ticket (yes, all of them)"]]);
  const first = t.split(/[,.;]/)[0].trim();
  return `In plain words: ${first.charAt(0).toLowerCase()}${first.slice(1)}`;
}

export type AiSelectionActionsProps = {
  text?: string;
  /** Characters revealed per tick while streaming. */
  speed?: number;
  /** Replace the canned rewrite with your own (may be async). */
  onRewrite?: (action: string, text: string) => string | Promise<string>;
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiSelectionActions({ text: initial = SAMPLE, speed = 3, onRewrite, corner = 16, sound = true, className }: AiSelectionActionsProps) {
  const [text, setText] = useState(initial);
  const [prev, setPrev] = useState<string | null>(null);
  const [sel, setSel] = useState<{ start: number; end: number; x: number; y: number } | null>(null);
  const [stream, setStream] = useState<{ start: number; end: number; shown: string } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const para = useRef<HTMLParagraphElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const play = useCallback((n: Parameters<typeof playSound>[0]) => sound && playSound(n), [sound]);
  useEffect(() => () => window.clearInterval(timer.current), []);

  useEffect(() => {
    const read = () => {
      const s = window.getSelection();
      const p = para.current, w = wrap.current;
      if (!s || s.isCollapsed || !s.rangeCount || !p || !w || stream) return setSel(null);
      const r = s.getRangeAt(0);
      if (!p.contains(r.startContainer) || !p.contains(r.endContainer)) return setSel(null);
      const pre = document.createRange();
      pre.selectNodeContents(p);
      pre.setEnd(r.startContainer, r.startOffset);
      const start = pre.toString().length;
      const end = start + r.toString().length;
      if (end - start < 2) return setSel(null);
      const rect = r.getBoundingClientRect(), box = w.getBoundingClientRect();
      setSel({ start, end, x: rect.left + rect.width / 2 - box.left, y: rect.top - box.top });
    };
    document.addEventListener("selectionchange", read);
    return () => document.removeEventListener("selectionchange", read);
  }, [stream]);

  const [barW, setBarW] = useState(300);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (bar.current) setBarW(bar.current.offsetWidth);
  }, [sel !== null]);

  const apply = async (id: ActionId) => {
    if (!sel) return;
    const { start, end } = sel;
    const chosen = text.slice(start, end);
    play("send");
    window.getSelection()?.removeAllRanges();
    setSel(null);
    const out = await (onRewrite ? onRewrite(id, chosen) : fakeRewrite(id, chosen));
    setPrev(text);
    const commit = () => {
      setText(text.slice(0, start) + out + text.slice(end));
      setStream(null);
      play("receive");
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return commit();
    let i = 0;
    setStream({ start, end, shown: "" });
    window.clearInterval(timer.current);
    timer.current = window.setInterval(() => {
      i += speed;
      if (i >= out.length) {
        window.clearInterval(timer.current);
        commit();
      } else setStream({ start, end, shown: out.slice(0, i) });
    }, 24);
  };

  const left = sel ? Math.max(barW / 2 + 4, Math.min((wrap.current?.clientWidth ?? 400) - barW / 2 - 4, sel.x)) : 0;

  return (
    <div ref={wrap} style={{ borderRadius: corner }} className={cn("relative w-full max-w-md border bg-card p-5 pt-12 shadow-card", className)}>
      <p className="mb-2 text-xs font-medium text-muted-foreground">Agent handbook · Draft</p>
      <p ref={para} className="text-[15px] leading-7 selection:bg-primary/20">
        {stream ? (
          <>
            {text.slice(0, stream.start)}
            <span className="rounded bg-primary/10 text-foreground">
              {stream.shown}
              <span aria-hidden className="ms-px inline-block h-[1.1em] w-0.5 translate-y-[0.2em] bg-primary motion-safe:animate-pulse" />
            </span>
            {text.slice(stream.end)}
          </>
        ) : (
          text
        )}
      </p>
      <div className="mt-3 flex h-8 items-center justify-between text-xs text-muted-foreground">
        <span>{stream ? "Rewriting…" : "Select some words to edit them."}</span>
        {prev && !stream && (
          <button
            type="button"
            onClick={() => {
              play("click");
              setText(prev);
              setPrev(null);
            }}
            className="flex min-h-8 items-center gap-1 rounded-lg px-2 font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Undo2 className="size-3.5 rtl:-scale-x-100" /> Undo
          </button>
        )}
      </div>
      <AnimatePresence>
        {sel && (
          <motion.div
            ref={bar}
            role="toolbar"
            aria-label="Edit selection"
            initial={{ opacity: 0, y: 6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 560, damping: 32 }}
            style={{ left, top: Math.max(4, sel.y - 52) }}
            className="absolute z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-2xl border bg-popover p-1 shadow-raised"
            onPointerDown={(e) => e.preventDefault()}
          >
            {ACTIONS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => apply(a.id)}
                className="flex min-h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-popover-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <a.icon className="size-3.5" /> <span className="hidden min-[420px]:inline">{a.label}</span>
                <span className="sr-only min-[420px]:hidden">{a.label}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
