// AI streaming text: an answer that types in word by word, like a model
// streaming tokens. Each new word fades up out of a soft blur, inline source
// chips ([1], [2]) pop in where the answer cites them, and a caret rides the
// last word. When the stream ends an action row (copy, retry, like, dislike)
// and follow-up suggestion chips rise in. Retry, or tapping a follow-up,
// replays the stream.
//
// Accessibility: the answer is one aria-live="polite" paragraph that is only
// announced once the stream is complete (aria-busy while streaming); chips are
// buttons with the source title as their name. Under prefers-reduced-motion the
// full answer shows at once with no caret.

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Copy, RotateCcw, ThumbsDown, ThumbsUp } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type StreamPart = string | { cite: number };
export type StreamSource = { title: string; site: string };

export type AiStreamingTextProps = {
  parts?: StreamPart[];
  sources?: StreamSource[];
  followUps?: string[];
  /** Words per second. */
  speed?: number;
  /** Start streaming on mount. */
  autoplay?: boolean;
  sound?: boolean;
  className?: string;
};

const DEFAULT_PARTS: StreamPart[] = [
  "Tiles lose most of their heat through the grout lines and the subfloor, so a thin heating mat under the tile warms a room faster than a thick one.",
  { cite: 1 },
  " Most installers lay a decoupling membrane first, which also stops hairline cracks from reaching the surface.",
  { cite: 2 },
  " Expect about 30 minutes to warm up, and budget around 120 watts per square metre for a bathroom.",
];
const DEFAULT_SOURCES: StreamSource[] = [
  { title: "Electric underfloor heating guide", site: "buildright.com" },
  { title: "Decoupling membranes explained", site: "tilepro.org" },
];
const DEFAULT_FOLLOWUPS = ["How much does it cost to run?", "Can I fit it over old tiles?"];

type Token = { kind: "word"; text: string } | { kind: "cite"; n: number };
const spring = { type: "spring", stiffness: 420, damping: 30 } as const;

export function AiStreamingText({
  parts = DEFAULT_PARTS,
  sources = DEFAULT_SOURCES,
  followUps = DEFAULT_FOLLOWUPS,
  speed = 14,
  autoplay = true,
  sound = true,
  className,
}: AiStreamingTextProps) {
  const reduce = useReducedMotion();
  const tokens = useMemo<Token[]>(
    () =>
      parts.flatMap<Token>((p) =>
        typeof p === "string" ? p.split(/\s+/).filter(Boolean).map((text) => ({ kind: "word", text })) : [{ kind: "cite", n: p.cite }],
      ),
    [parts],
  );
  const [count, setCount] = useState(autoplay && !reduce ? 0 : tokens.length);
  const [run, setRun] = useState(0);
  const [copied, setCopied] = useState(false);
  const [vote, setVote] = useState<"up" | "down" | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const done = count >= tokens.length;

  useEffect(() => {
    if (reduce) {
      setCount(tokens.length);
      return;
    }
    if (run === 0 && !autoplay) return;
    setCount(0);
    const id = window.setInterval(() => {
      setCount((c) => {
        if (c + 1 >= tokens.length) window.clearInterval(id);
        return c + 1;
      });
    }, 1000 / Math.max(1, speed));
    return () => window.clearInterval(id);
  }, [run, speed, tokens.length, reduce, autoplay]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const replay = () => {
    if (sound) playSound("refresh");
    setVote(null);
    setRun((r) => r + 1);
  };
  const copy = async () => {
    const text = tokens.map((t) => (t.kind === "word" ? t.text : `[${t.n}]`)).join(" ").replace(/ \[/g, "[");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* clipboard can be blocked; the check still confirms the press */
    }
    if (sound) playSound("success");
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  };
  const rate = (v: "up" | "down") => {
    if (sound) playSound(vote === v ? "uncheck" : "check");
    setVote((cur) => (cur === v ? null : v));
  };

  const action =
    "flex size-10 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] hover:bg-muted hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div className={cn("w-80 max-w-full rounded-3xl border bg-card p-4 shadow-card", className)}>
      <p aria-live="polite" aria-busy={!done} className="text-sm leading-relaxed text-card-foreground">
        {tokens.slice(0, count).map((t, i) => {
          const isLast = i === count - 1;
          if (t.kind === "cite") {
            const src = sources[t.n - 1];
            return (
              <span key={i} className="group relative ms-0.5 me-1 inline-block align-baseline">
                <motion.button
                  type="button"
                  aria-label={`Source ${t.n}: ${src?.title ?? ""}`}
                  initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={spring}
                  onClick={() => sound && playSound("tap")}
                  className="inline-flex h-[1.3rem] min-w-[1.3rem] items-center justify-center rounded-full border bg-muted px-1 text-[11px] font-medium tabular-nums text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {t.n}
                </motion.button>
                {src && (
                  <span role="tooltip" className="pointer-events-none absolute bottom-full start-1/2 z-10 mb-1.5 w-max max-w-48 -translate-x-1/2 rounded-lg border bg-popover px-2 py-1 text-[11px] leading-tight text-popover-foreground opacity-0 shadow-raised transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 rtl:translate-x-1/2">
                    <span className="block font-medium">{src.title}</span>
                    <span className="text-muted-foreground">{src.site}</span>
                  </span>
                )}
              </span>
            );
          }
          return (
            <motion.span
              key={i}
              initial={reduce ? false : { opacity: 0, y: 4, filter: "blur(3px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="inline-block whitespace-pre-wrap"
            >
              {t.text}
              {isLast && !done && !reduce && <span aria-hidden className="ms-0.5 inline-block h-[1em] w-0.5 translate-y-[0.15em] motion-safe:animate-pulse rounded-full bg-primary" />}
              {" "}
            </motion.span>
          );
        })}
      </p>

      <AnimatePresence>
        {done && (
          <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="mt-3 border-t pt-2">
            <div className="flex items-center gap-0.5">
              <button type="button" aria-label={copied ? "Copied" : "Copy answer"} onClick={copy} className={action}>
                {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
              </button>
              <button type="button" aria-label="Retry" onClick={replay} className={action}>
                <RotateCcw className="size-4" />
              </button>
              <button type="button" aria-label="Good answer" aria-pressed={vote === "up"} onClick={() => rate("up")} className={cn(action, vote === "up" && "bg-accent text-accent-foreground")}>
                <ThumbsUp className="size-4" />
              </button>
              <button type="button" aria-label="Bad answer" aria-pressed={vote === "down"} onClick={() => rate("down")} className={cn(action, vote === "down" && "bg-accent text-accent-foreground")}>
                <ThumbsDown className="size-4" />
              </button>
            </div>
            {followUps.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {followUps.map((q, i) => (
                  <motion.button
                    key={q}
                    type="button"
                    initial={reduce ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...spring, delay: 0.08 + i * 0.06 }}
                    onClick={() => {
                      if (sound) playSound("select");
                      setVote(null);
                      setRun((r) => r + 1);
                    }}
                    className="min-h-9 rounded-full border bg-background px-3 text-xs text-foreground transition-[background-color,transform] hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    {q}
                  </motion.button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
