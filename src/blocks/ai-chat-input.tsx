// AI chat input: the composer of an assistant chat. The field grows line by
// line as you type (up to a limit, then scrolls). The round action button
// morphs with the state: a microphone while empty, a filled send arrow once
// there is text, and a stop square ringed by a spinner while the reply streams.
// Sending lifts your message into the thread above and a simulated reply
// streams in word by word (local timers, no network); Stop cuts it short.
// The paperclip adds an attachment chip that springs in and can be removed.
// Accessibility: a real <textarea> with a label; Enter sends, Shift+Enter adds a
// line. The action button's name follows its state, the thread is a polite
// live log, and every timer is cleared on unmount.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, FileText, Mic, Paperclip, Square, X } from "lucide-react";

import { cn } from "@/lib/cn";

type Msg = { id: number; role: "user" | "assistant"; text: string; file?: string };

export type AiChatInputProps = {
  placeholder?: string;
  /** Lines the field grows to before it scrolls. */
  maxRows?: number;
  /** Time between streamed words of the reply, in ms. */
  streamSpeed?: number;
  /** Corner radius of the composer in px. */
  corner?: number;
  /** Produces the (simulated) reply to a message. */
  reply?: (message: string) => string;
  /** Called with each message the user sends. */
  onSend?: (message: string, file?: string) => void;
  className?: string;
};

const LINE = 22;

const defaultReply = (m: string) =>
  /summar/i.test(m)
    ? "Here's the short version: revenue grew 18% quarter on quarter, churn held at 2.1%, and the two biggest risks are hiring and the Q4 launch date."
    : /email|draft|write/i.test(m)
      ? "Sure. Here's a draft: “Hi Priya, thanks for the walkthrough today. I've shared the notes and next steps in the doc. Talk Thursday!”"
      : "Good question. I'd start with the smallest version that proves the idea, show it to three real users this week, and let what they do decide the next step.";

export function AiChatInput({ placeholder = "Ask anything…", maxRows = 5, streamSpeed = 55, corner = 22, reply = defaultReply, onSend, className }: AiChatInputProps) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<string | null>(null);
  const [thread, setThread] = useState<Msg[]>([]);
  const [streaming, setStreaming] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const stream = useRef<{ timer: number; id: number }>({ timer: 0, id: 0 });
  const nextId = useRef(1);

  useEffect(() => () => window.clearTimeout(stream.current.timer), []);

  // Grow the field to fit, up to maxRows.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    const max = LINE * maxRows + 20;
    el.style.height = `${Math.min(max, el.scrollHeight)}px`;
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
  }, [text, maxRows]);

  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread]);

  const stop = () => {
    window.clearTimeout(stream.current.timer);
    setStreaming(false);
    // Stopped before the first word: drop the empty reply bubble.
    setThread((t) => t.filter((m) => m.role === "user" || m.text));
  };

  const send = () => {
    const msg = text.trim();
    if (!msg || streaming) return;
    onSend?.(msg, file ?? undefined);
    const words = reply(msg).split(/(\s+)/);
    const userId = nextId.current++;
    const botId = nextId.current++;
    setThread((t) => [...t.slice(-4), { id: userId, role: "user", text: msg, file: file ?? undefined }, { id: botId, role: "assistant", text: "" }]);
    setText("");
    setFile(null);
    setStreaming(true);
    let i = 0;
    const tick = () => {
      i += 2; // a word and the space after it
      setThread((t) => t.map((m) => (m.id === botId ? { ...m, text: words.slice(0, i).join("") } : m)));
      if (i >= words.length) setStreaming(false);
      else stream.current.timer = window.setTimeout(tick, streamSpeed * (0.6 + Math.random() * 0.8));
    };
    stream.current.timer = window.setTimeout(tick, 420);
  };

  const mode: "mic" | "send" | "stop" = streaming ? "stop" : text.trim() ? "send" : "mic";
  const spring = { type: "spring", stiffness: 520, damping: 30 } as const;

  return (
    <div className={cn("flex w-full max-w-80 flex-col gap-2", className)}>
      <div ref={log} role="log" aria-live="polite" aria-label="Conversation" className="flex max-h-32 flex-col gap-1.5 overflow-y-auto px-0.5">
        <AnimatePresence initial={false}>
          {thread.map((m) => (
            <motion.div
              key={m.id}
              layout="position"
              initial={m.role === "user" ? { opacity: 0, y: 40, scale: 0.9 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={spring}
              className={cn(
                "max-w-[85%] rounded-2xl px-3 py-2 text-[13px] leading-snug",
                m.role === "user" ? "self-end rounded-ee-md bg-primary text-primary-foreground" : "self-start rounded-es-md bg-muted text-foreground",
              )}
            >
              {m.file && (
                <span className="mb-1 flex items-center gap-1 text-[11px] opacity-80">
                  <FileText className="size-3" />
                  {m.file}
                </span>
              )}
              {m.text || (
                <span className="inline-flex gap-1 py-1" aria-label="Thinking">
                  {[0, 1, 2].map((k) => (
                    <motion.span key={k} className="size-1.5 rounded-full bg-muted-foreground" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: k * 0.15 }} />
                  ))}
                </span>
              )}
              {m.role === "assistant" && streaming && m.id === thread[thread.length - 1]?.id && m.text && (
                <motion.span aria-hidden className="ms-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 bg-foreground" animate={{ opacity: [1, 0] }} transition={{ repeat: Infinity, duration: 0.8 }} />
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div style={{ borderRadius: corner }} className="flex flex-col border bg-card p-1.5 shadow-raised focus-within:ring-[3px] focus-within:ring-ring/50">
        <AnimatePresence initial={false}>
          {file && (
            <motion.div
              key="file"
              initial={{ opacity: 0, height: 0, scale: 0.9 }}
              animate={{ opacity: 1, height: "auto", scale: 1 }}
              exit={{ opacity: 0, height: 0, scale: 0.9 }}
              transition={spring}
              className="origin-top-left overflow-hidden px-1 pt-0.5 rtl:origin-top-right"
            >
              <span className="mb-1 inline-flex h-8 items-center gap-1 rounded-xl border bg-muted ps-2 pe-0.5 text-xs">
                <FileText className="size-3.5 text-primary" />
                {file}
                <button type="button" aria-label={`Remove ${file}`} onClick={() => setFile(null)} className="-my-1 flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <X className="size-3" />
                </button>
              </span>
            </motion.div>
          )}
        </AnimatePresence>
        <textarea
          ref={area}
          rows={1}
          aria-label="Message"
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          style={{ lineHeight: `${LINE}px` }}
          className="block w-full resize-none bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground"
        />
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Attach a file"
            onClick={() => setFile((f) => (f ? f : "Q3-board-report.pdf"))}
            className="flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Paperclip className="size-[18px]" />
          </button>
          <motion.button
            type="button"
            aria-label={mode === "stop" ? "Stop generating" : mode === "send" ? "Send message" : "Voice input"}
            onClick={mode === "stop" ? stop : mode === "send" ? send : () => area.current?.focus()}
            whileTap={{ scale: 0.88 }}
            animate={{ scale: mode === "send" ? 1 : 0.92 }}
            transition={spring}
            className={cn(
              "relative flex size-10 items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              mode === "mic" ? "text-muted-foreground hover:bg-muted" : "bg-primary text-primary-foreground shadow-card",
            )}
          >
            {mode === "stop" && (
              <motion.svg aria-hidden viewBox="0 0 40 40" className="absolute inset-0" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}>
                <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="28 85" strokeLinecap="round" />
              </motion.svg>
            )}
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={mode}
                initial={{ scale: 0.3, opacity: 0, rotate: mode === "send" ? -90 : 0 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                exit={{ scale: 0.3, opacity: 0 }}
                transition={spring}
                className="inline-flex"
              >
                {mode === "stop" ? <Square className="size-3.5 fill-current" /> : mode === "send" ? <ArrowUp className="size-[18px]" strokeWidth={2.5} /> : <Mic className="size-[18px]" />}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>
      </div>
    </div>
  );
}
