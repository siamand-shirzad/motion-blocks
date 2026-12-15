// Chat thread: a one-to-one conversation for an app's built-in chat. Messages
// from the same person in a run are grouped (only the last bubble gets a
// tail), days are separated by small labels, and your own messages show
// ticks that go sent → delivered → read. Type in the composer (it grows up
// to five lines; Enter sends, Shift+Enter adds a line) and the bubble springs
// up out of it; the other side then shows a typing indicator and answers.
// Hover or focus a bubble to reply to it: a quote appears above the composer
// and in the sent bubble. If you have scrolled up when something arrives, a
// "New message" pill appears instead of yanking you down.
// Accessibility: the list is a role="log" with aria-live so arrivals are
// read; each bubble has an accessible name with the sender and time; the
// composer is a labelled textarea; the typing dots are motion-safe only.

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, Check, CheckCheck, Paperclip, Reply, SendHorizontal, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type ChatMessage = { id: string; from: "me" | "them"; text: string; at: number; status?: "sent" | "delivered" | "read"; replyTo?: string };

export type ChatThreadProps = {
  /** The starting conversation; the thread keeps its own state after that. */
  defaultMessages?: ChatMessage[];
  onSend?: (message: ChatMessage) => void;
  contact?: { name: string; role?: string };
  /** Simulate the other side typing and answering. */
  autoReply?: boolean;
  showAvatars?: boolean;
  showStatus?: boolean;
  /** Bubble corner radius in px. */
  corner?: number;
  placeholder?: string;
  className?: string;
};

const MIN = 60000;
export const sampleThread = (now = Date.now()): ChatMessage[] => [
  { id: "m1", from: "them", text: "Morning! Is the Harbor Interiors order still going out today?", at: now - 26 * 60 * MIN },
  { id: "m2", from: "me", text: "Yes, the truck leaves at 2 PM.", at: now - 25.9 * 60 * MIN, status: "read" },
  { id: "m3", from: "them", text: "Can you add 40 more gypsum boards to it?", at: now - 42 * MIN },
  { id: "m4", from: "them", text: "Same 12.5 mm as last time.", at: now - 41 * MIN },
  { id: "m5", from: "me", text: "Checking stock now 👀", at: now - 39 * MIN, status: "read" },
  { id: "m6", from: "me", text: "We have 320 on hand, so that works. I'll update INV-2048.", at: now - 38 * MIN, status: "read" },
];

const REPLIES = ["Perfect, thanks!", "Great, I'll let the site know.", "👍 Talk soon.", "Can you send the updated invoice when it's ready?"];
const time = (t: number) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const dayLabel = (t: number) => {
  const d = new Date(t), n = new Date();
  const days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
};
const initials = (n: string) => n.split(" ").map((w) => w[0]).slice(0, 2).join("");

export function ChatThread({
  defaultMessages: initial,
  onSend,
  contact = { name: "Daniel Okafor", role: "Site manager · Harbor Interiors" },
  autoReply = true,
  showAvatars = true,
  showStatus = true,
  corner = 18,
  placeholder = "Write a message…",
  className,
}: ChatThreadProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => initial ?? sampleThread());
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [typing, setTyping] = useState(false);
  const [pinned, setPinned] = useState(true); // scrolled to the bottom
  const [unseen, setUnseen] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const timers = useRef<number[]>([]);
  const replyIndex = useRef(0);
  const id = useId();

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));

  // Stick to the bottom when already there; otherwise count what arrived.
  const count = messages.length + (typing ? 1 : 0);
  const prevCount = useRef(count);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (prevCount.current === count) {
      el.scrollTop = el.scrollHeight;
    } else if (pinned || messages[messages.length - 1]?.from === "me") {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    } else if (count > prevCount.current) setUnseen((u) => u + 1);
    prevCount.current = count;
    // Only reacts to the list growing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  // Grow the composer with its text, up to five lines.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 5 * 20 + 20)}px`;
  }, [draft]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    const msg: ChatMessage = { id: `${id}-${Date.now()}`, from: "me", text, at: Date.now(), status: "sent", replyTo: replyTo?.id };
    setMessages((m) => [...m, msg]);
    onSend?.(msg);
    setDraft("");
    setReplyTo(null);
    const mark = (status: ChatMessage["status"]) => setMessages((m) => m.map((x) => (x.id === msg.id ? { ...x, status } : x)));
    later(600, () => mark("delivered"));
    if (!autoReply) return;
    later(1300, () => {
      mark("read");
      setTyping(true);
    });
    later(2900, () => {
      setTyping(false);
      setMessages((m) => [...m, { id: `${id}-r-${Date.now()}`, from: "them", text: REPLIES[replyIndex.current++ % REPLIES.length], at: Date.now() }]);
    });
  };

  const byId = new Map(messages.map((m) => [m.id, m]));
  const r = corner, s = Math.max(4, corner / 4);

  return (
    <section aria-label={`Chat with ${contact.name}`} className={cn("flex h-full min-h-0 w-full max-w-md flex-col overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      <header className="flex items-center gap-3 border-b px-4 py-2.5">
        <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-chart-2/20 text-xs font-semibold">
          {initials(contact.name)}
          <span className="absolute -bottom-0.5 -end-0.5 size-3 rounded-full border-2 border-card bg-success" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{contact.name}</p>
          <div className="relative h-4 overflow-hidden text-xs text-muted-foreground">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={typing ? "t" : "r"} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} className={cn("truncate", typing && "text-primary")}>
                {typing ? "typing…" : contact.role ?? "Online"}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scroller}
          role="log"
          aria-live="polite"
          aria-label="Messages"
          onScroll={(e) => {
            const el = e.currentTarget;
            const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
            setPinned(atBottom);
            if (atBottom) setUnseen(0);
          }}
          className="h-full overflow-y-auto overscroll-contain bg-muted/30 px-3 py-3"
        >
          {messages.map((m, i) => {
            const prev = messages[i - 1], next = messages[i + 1];
            const newDay = !prev || dayLabel(prev.at) !== dayLabel(m.at);
            const first = newDay || prev?.from !== m.from || m.at - prev.at > 5 * MIN;
            const last = !next || next.from !== m.from || next.at - m.at > 5 * MIN || dayLabel(next.at) !== dayLabel(m.at);
            const mine = m.from === "me";
            const quote = m.replyTo ? byId.get(m.replyTo) : undefined;
            // Logical corners: the tail sits at the bottom of the sender's side.
            const radius = mine
              ? { borderStartStartRadius: r, borderEndStartRadius: r, borderStartEndRadius: first ? r : s, borderEndEndRadius: s }
              : { borderStartEndRadius: r, borderEndEndRadius: r, borderStartStartRadius: first ? r : s, borderEndStartRadius: s };
            return (
              <div key={m.id}>
                {newDay && (
                  <p className="my-3 text-center">
                    <span className="rounded-full bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-card">{dayLabel(m.at)}</span>
                  </p>
                )}
                <motion.div
                  initial={{ opacity: 0, y: 16, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 520, damping: 32 }}
                  style={{ transformOrigin: mine ? "100% 100%" : "0% 100%" }}
                  className={cn("group flex items-end gap-2", mine ? "flex-row-reverse" : "", first ? "mt-2" : "mt-0.5")}
                >
                  {showAvatars && !mine && (
                    <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-full bg-chart-2/20 text-[10px] font-semibold", !last && "invisible")}>{initials(contact.name)}</span>
                  )}
                  <div
                    tabIndex={0}
                    aria-label={`${mine ? "You" : contact.name} at ${time(m.at)}: ${m.text}${mine && showStatus && m.status ? `, ${m.status}` : ""}`}
                    style={radius}
                    className={cn(
                      "relative max-w-[78%] px-3 py-2 text-sm leading-snug outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      mine ? "bg-primary text-primary-foreground" : "bg-card text-card-foreground shadow-card",
                    )}
                  >
                    {quote && (
                      <span className={cn("mb-1.5 block border-s-2 ps-2 text-xs", mine ? "border-primary-foreground/60 text-primary-foreground/80" : "border-primary/60 text-muted-foreground")}>
                        <span className="block font-medium">{quote.from === "me" ? "You" : contact.name}</span>
                        <span className="line-clamp-1">{quote.text}</span>
                      </span>
                    )}
                    <span className="whitespace-pre-wrap break-words">{m.text}</span>
                    <span className={cn("ms-2 inline-flex translate-y-0.5 items-center gap-0.5 align-bottom text-[10px] tabular-nums", mine ? "text-primary-foreground/75" : "text-muted-foreground")}>
                      {time(m.at)}
                      {mine && showStatus && m.status && (
                        <AnimatePresence mode="popLayout" initial={false}>
                          <motion.span key={m.status} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={cn("inline-flex", m.status === "read" && "text-primary-foreground")}>
                            {m.status === "sent" ? <Check className="size-3" /> : <CheckCheck className="size-3" />}
                          </motion.span>
                        </AnimatePresence>
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Reply to: ${m.text}`}
                    onClick={() => {
                      setReplyTo(m);
                      area.current?.focus();
                    }}
                    className="mb-1 grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 group-focus-within:opacity-100 group-hover:opacity-100"
                  >
                    <Reply className="size-4 rtl:-scale-x-100" />
                  </button>
                </motion.div>
              </div>
            );
          })}
          <AnimatePresence>
            {typing && (
              <motion.div key="typing" initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="mt-2 flex items-end gap-2" style={{ transformOrigin: "0% 100%" }} aria-label={`${contact.name} is typing`}>
                {showAvatars && <span aria-hidden className="grid size-7 place-items-center rounded-full bg-chart-2/20 text-[10px] font-semibold">{initials(contact.name)}</span>}
                <span className="flex h-9 items-center gap-1 bg-card px-3.5 shadow-card" style={{ borderRadius: r, borderEndStartRadius: s }}>
                  {[0, 1, 2].map((d) => (
                    <motion.span key={d} className="size-1.5 rounded-full bg-muted-foreground" animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }} transition={{ duration: 0.9, repeat: Infinity, delay: d * 0.15, ease: "easeInOut" }} />
                  ))}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <AnimatePresence>
          {!pinned && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.9 }}
              onClick={() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" })}
              className="absolute bottom-3 start-1/2 inline-flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-full border bg-popover px-3 text-xs font-medium shadow-raised rtl:translate-x-1/2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <ArrowDown className="size-3.5" />
              {unseen ? `${unseen} new ${unseen === 1 ? "message" : "messages"}` : "Latest"}
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="border-t p-2"
      >
        <AnimatePresence initial={false}>
          {replyTo && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mb-2 flex items-center gap-2 rounded-lg border-s-2 border-primary bg-muted/60 py-1.5 pe-1 ps-2.5 text-xs">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-primary">Replying to {replyTo.from === "me" ? "yourself" : contact.name}</span>
                  <span className="block truncate text-muted-foreground">{replyTo.text}</span>
                </span>
                <button type="button" aria-label="Cancel reply" onClick={() => setReplyTo(null)} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-background focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <X className="size-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="flex items-end gap-1.5">
          <button type="button" aria-label="Attach a file" className="grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <Paperclip className="size-4" />
          </button>
          <textarea
            ref={area}
            rows={1}
            value={draft}
            aria-label={`Message ${contact.name}`}
            placeholder={placeholder}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              } else if (e.key === "Escape" && replyTo) setReplyTo(null);
            }}
            className="max-h-[120px] min-h-10 flex-1 resize-none rounded-xl border bg-background px-3 py-2.5 text-sm leading-5 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
          />
          <motion.button
            type="submit"
            aria-label="Send"
            disabled={!draft.trim()}
            animate={{ scale: draft.trim() ? 1 : 0.88, opacity: draft.trim() ? 1 : 0.5 }}
            whileTap={{ scale: 0.86 }}
            transition={{ type: "spring", stiffness: 600, damping: 24 }}
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <SendHorizontal className="size-4 rtl:-scale-x-100" />
          </motion.button>
        </div>
      </form>
    </section>
  );
}
