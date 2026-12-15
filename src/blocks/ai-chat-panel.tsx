// AI chat panel: a compact assistant panel with two tabs (Chat and Saved),
// message bubbles, and a composer. Send a message (Enter or the arrow) and it
// slides in on your side, the assistant shows a bouncing typing indicator, then
// replies with a "Thought for Ns" disclosure above the answer. The bookmark on
// a reply files it under Saved. Replies are canned so the block needs no API.
//
// Accessibility: tabs use role="tablist" with arrow keys, the message list is a
// polite log, the composer is a labelled textarea (Shift+Enter for a new line)
// and the send button is disabled while empty. Typing dots stop moving under
// prefers-reduced-motion.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp, Bookmark, ChevronRight, Sparkles } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

type Message = { id: number; role: "user" | "assistant"; text: string; reasoning?: string; seconds?: number };

export type AiChatPanelProps = {
  initial?: Message[];
  replies?: { reasoning: string; text: string }[];
  /** Milliseconds the typing indicator shows before a reply. */
  replyDelay?: number;
  /** Panel height in px. */
  height?: number;
  sound?: boolean;
  className?: string;
};

const INITIAL: Message[] = [
  { id: 1, role: "assistant", text: "Hi Mara, I am your planning assistant. Ask me about the launch schedule, budget or the team.", seconds: 0 },
];
const REPLIES = [
  { reasoning: "The launch is on May 14. Design freeze is a week earlier and QA needs five working days, so the real deadline for features is April 30.", text: "Feature work should wrap by April 30 so QA gets a full week before the May 14 launch." },
  { reasoning: "Marketing asked for 18k, finance approved 15k. The gap is mostly the paid social line, which can be phased.", text: "You are 3k over what finance approved. Phasing paid social into two bursts closes most of that gap." },
  { reasoning: "Two engineers are out the week of April 21, so capacity drops by about 30 percent that week.", text: "Plan around April 21: two engineers are out, so I would move the migration to the week before." },
];

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;
const TABS = ["Chat", "Saved"] as const;

function Typing() {
  const reduce = useReducedMotion();
  return (
    <div className="flex h-9 w-14 items-center justify-center gap-1 rounded-2xl rounded-es-md bg-muted" role="status" aria-label="Assistant is typing">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="size-1.5 rounded-full bg-muted-foreground" animate={reduce ? { opacity: 0.6 } : { y: [0, -4, 0], opacity: [0.4, 1, 0.4] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.14, ease: "easeInOut" }} />
      ))}
    </div>
  );
}

export function AiChatPanel({ initial = INITIAL, replies = REPLIES, replyDelay = 1300, height = 400, sound = true, className }: AiChatPanelProps) {
  const reduce = useReducedMotion();
  const uid = useId();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Chat");
  const [messages, setMessages] = useState<Message[]>(initial);
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const nextId = useRef(100);
  const replyIndex = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [messages, typing, tab, reduce]);

  const send = () => {
    const text = draft.trim();
    if (!text || typing) return;
    if (sound) playSound("send");
    setMessages((m) => [...m, { id: nextId.current++, role: "user", text }]);
    setDraft("");
    setTyping(true);
    const r = replies[replyIndex.current++ % replies.length];
    timer.current = window.setTimeout(() => {
      setTyping(false);
      setMessages((m) => [...m, { id: nextId.current++, role: "assistant", text: r.text, reasoning: r.reasoning, seconds: 2 + (replyIndex.current % 4) }]);
      if (sound) playSound("receive");
    }, replyDelay);
  };

  const switchTab = (t: (typeof TABS)[number]) => {
    if (t === tab) return;
    if (sound) playSound("tap");
    setTab(t);
  };
  const onTabKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = tab === "Chat" ? "Saved" : "Chat";
    switchTab(next);
    (e.currentTarget.querySelector(`[data-tab="${next}"]`) as HTMLElement | null)?.focus();
  };

  const visible = tab === "Chat" ? messages : messages.filter((m) => saved.has(m.id));

  return (
    <div style={{ height }} className={cn("flex w-80 max-w-full flex-col overflow-hidden rounded-3xl border bg-card shadow-card", className)}>
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <span className="flex size-7 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Sparkles className="size-3.5" />
        </span>
        <div role="tablist" aria-label="Panel" onKeyDown={onTabKey} className="relative ms-auto flex rounded-full bg-muted/70 p-0.5">
          {TABS.map((t) => (
            <button key={t} type="button" role="tab" id={`${uid}-${t}`} data-tab={t} aria-selected={tab === t} aria-controls={`${uid}-panel`} tabIndex={tab === t ? 0 : -1} onClick={() => switchTab(t)} className={cn("relative min-h-9 rounded-full px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", tab === t ? "text-foreground" : "text-muted-foreground")}>
              {tab === t && <motion.span layoutId={`${uid}-tab`} className="absolute inset-0 rounded-full bg-card shadow-card" transition={{ type: "spring", stiffness: 480, damping: 36 }} />}
              <span className="relative">
                {t}
                {t === "Saved" && saved.size > 0 && <span className="ms-1 tabular-nums text-muted-foreground">{saved.size}</span>}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div ref={log} id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-${tab}`} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {visible.length === 0 && <p className="pt-10 text-center text-xs text-muted-foreground">Bookmark a reply and it will be kept here.</p>}
        <AnimatePresence initial={false}>
          {visible.map((m) => {
            const mine = m.role === "user";
            return (
              <motion.div key={m.id} layout={!reduce} initial={reduce ? false : { opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring} className={cn("flex flex-col gap-1", mine ? "items-end" : "items-start")}>
                {m.reasoning && (
                  <div className="max-w-[90%]">
                    <button
                      type="button"
                      aria-expanded={open.has(m.id)}
                      onClick={() => {
                        if (sound) playSound("tap");
                        setOpen((s) => {
                          const n = new Set(s);
                          if (!n.delete(m.id)) n.add(m.id);
                          return n;
                        });
                      }}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-[11px] text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <ChevronRight className={cn("size-3 transition-transform rtl:-scale-x-100", open.has(m.id) && "rotate-90 rtl:rotate-90")} /> Thought for {m.seconds}s
                    </button>
                    <AnimatePresence initial={false}>
                      {open.has(m.id) && (
                        <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="overflow-hidden border-s-2 ps-2.5 text-xs leading-relaxed text-muted-foreground">
                          {m.reasoning}
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>
                )}
                <div className="group flex max-w-[90%] items-end gap-1">
                  <p className={cn("rounded-2xl px-3 py-2 text-sm leading-snug", mine ? "rounded-ee-md bg-primary text-primary-foreground" : "rounded-es-md bg-muted text-foreground")}>{m.text}</p>
                  {!mine && m.seconds !== 0 && (
                    <button
                      type="button"
                      aria-label={saved.has(m.id) ? "Remove from saved" : "Save reply"}
                      aria-pressed={saved.has(m.id)}
                      onClick={() => {
                        if (sound) playSound(saved.has(m.id) ? "uncheck" : "check");
                        setSaved((s) => {
                          const n = new Set(s);
                          if (!n.delete(m.id)) n.add(m.id);
                          return n;
                        });
                      }}
                      className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <Bookmark className={cn("size-3.5", saved.has(m.id) && "fill-current text-primary")} />
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
          {typing && tab === "Chat" && (
            <motion.div key="typing" initial={reduce ? false : { opacity: 0, y: 8, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={spring}>
              <Typing />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <form
        className="flex items-end gap-2 border-t p-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          aria-label="Message"
          rows={1}
          value={draft}
          placeholder="Ask anything…"
          onChange={(e) => {
            setDraft(e.target.value);
            if (sound) playSound("type", Math.random());
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          className="max-h-24 min-h-10 flex-1 resize-none rounded-2xl border bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <button type="submit" aria-label="Send message" disabled={!draft.trim() || typing} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card transition-[opacity,transform] active:scale-90 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <ArrowUp className="size-4" />
        </button>
      </form>
    </div>
  );
}
