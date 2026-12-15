// AI prompt bar: a composer for talking to an agent. Type "@" to mention a
// source (files, people) from a popover, type "/" at the start for slash
// commands, pick the model from a dropdown, or press the microphone to dictate:
// recording shows a live waveform and a timer, and stopping drops the
// transcribed text into the box. Enter sends (Shift+Enter adds a line), after
// which the prompt is echoed above the bar. Dictation here is simulated, so the
// block never asks for the microphone.
//
// Accessibility: the textarea is a combobox for the mention/command popover
// (aria-expanded, aria-controls, aria-activedescendant, listbox/option roles;
// arrows move, Enter or Tab picks, Escape closes). The model picker is a
// button + listbox. The waveform is decorative; recording is announced.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp, AtSign, Check, ChevronDown, FileText, Mic, Slash, Square, User, Zap } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type PromptItem = { id: string; label: string; hint: string; kind?: "file" | "person" };

export type AiPromptBarProps = {
  sources?: PromptItem[];
  commands?: PromptItem[];
  models?: string[];
  /** Text "dictated" when recording stops. */
  dictation?: string;
  onSend?: (text: string, model: string) => void;
  sound?: boolean;
  className?: string;
};

const SOURCES: PromptItem[] = [
  { id: "s1", label: "Q3-roadmap.pdf", hint: "Document, 12 pages", kind: "file" },
  { id: "s2", label: "customer-interviews.md", hint: "Notes, updated today", kind: "file" },
  { id: "s3", label: "Priya Nair", hint: "Product lead", kind: "person" },
  { id: "s4", label: "Marcus Webb", hint: "Engineering manager", kind: "person" },
];
const COMMANDS: PromptItem[] = [
  { id: "c1", label: "summarize", hint: "Condense the selected sources" },
  { id: "c2", label: "translate", hint: "Translate into another language" },
  { id: "c3", label: "explain", hint: "Explain it step by step" },
  { id: "c4", label: "draft-email", hint: "Write a first draft reply" },
];
const MODELS = ["Atlas 2 Fast", "Atlas 2 Pro", "Atlas 2 Deep"];

const spring = { type: "spring", stiffness: 520, damping: 34 } as const;
const BARS = 22;

export function AiPromptBar({ sources = SOURCES, commands = COMMANDS, models = MODELS, dictation = "Summarize the main risks and who owns each one.", onSend, sound = true, className }: AiPromptBarProps) {
  const reduce = useReducedMotion();
  const uid = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [model, setModel] = useState(models[0]);
  const [modelOpen, setModelOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const [active, setActive] = useState(0);
  const [mentions, setMentions] = useState<PromptItem[]>([]);
  const [sent, setSent] = useState<string | null>(null);
  const [caret, setCaret] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  // Which popover (if any) the text before the caret asks for.
  const before = text.slice(0, caret);
  const at = /(^|\s)@([\w.-]*)$/.exec(before);
  const slash = /^\/([\w-]*)$/.exec(before);
  const kind = dismissed ? null : at ? "mention" : slash ? "command" : null;
  const query = (at?.[2] ?? slash?.[1] ?? "").toLowerCase();
  const pool = kind === "mention" ? sources : kind === "command" ? commands : [];
  const items = pool.filter((p) => p.label.toLowerCase().includes(query));
  const open = kind !== null && items.length > 0;

  useEffect(() => setActive(0), [query, kind]);
  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => setSecs((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recording]);
  const popoverWasOpen = useRef(false);
  useEffect(() => {
    if (open !== popoverWasOpen.current && sound) playSound(open ? "open" : "close");
    popoverWasOpen.current = open;
  }, [open, sound]);

  const pick = (item: PromptItem) => {
    if (sound) playSound("select");
    const start = kind === "mention" ? before.length - (at![2].length + 1) : 0;
    const insert = kind === "mention" ? `@${item.label} ` : `/${item.label} `;
    const next = text.slice(0, start) + insert + text.slice(caret);
    setText(next);
    if (kind === "mention") setMentions((m) => (m.some((x) => x.id === item.id) ? m : [...m, item]));
    const pos = start + insert.length;
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(pos, pos);
      setCaret(pos);
    });
  };

  const send = () => {
    const value = text.trim();
    if (!value) return;
    if (sound) playSound("send");
    onSend?.(value, model);
    setSent(value);
    setText("");
    setMentions([]);
    setCaret(0);
  };

  const toggleRecord = () => {
    if (recording) {
      setRecording(false);
      if (sound) playSound("release");
      setText((t) => (t ? `${t} ${dictation}` : dictation));
      setCaret(Infinity);
    } else {
      if (sound) playSound("press");
      setSecs(0);
      setRecording(true);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setActive((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
        if (sound) playSound("tick", (active + 1) / items.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        pick(items[active]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setDismissed(true);
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const mmss = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  return (
    <div className={cn("relative w-80 max-w-full", className)}>
      <AnimatePresence>
        {sent && (
          <motion.div key={sent} initial={reduce ? false : { opacity: 0, y: 10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={spring} className="mb-2 ms-auto w-fit max-w-[90%] rounded-2xl rounded-ee-md bg-primary px-3 py-2 text-sm text-primary-foreground">
            {sent}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative rounded-3xl border bg-card p-2 shadow-card focus-within:ring-[3px] focus-within:ring-ring/30">
        <AnimatePresence>
          {open && (
            <motion.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, transition: { duration: 0.1 } }}
              transition={spring}
              className="absolute inset-x-2 bottom-full z-20 mb-2 origin-bottom overflow-hidden rounded-2xl border bg-popover p-1 shadow-raised"
            >
              <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-muted-foreground">{kind === "mention" ? "Add a source" : "Commands"}</p>
              <ul id={`${uid}-list`} role="listbox" aria-label={kind === "mention" ? "Sources" : "Commands"}>
                {items.map((it, i) => (
                  <li key={it.id} id={`${uid}-o${i}`} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); pick(it); }} className={cn("flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-sm", i === active && "bg-accent text-accent-foreground")}>
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                      {kind === "command" ? <Slash className="size-3" /> : it.kind === "person" ? <User className="size-3.5" /> : <FileText className="size-3.5" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{it.label}</span>
                    <span className="hidden truncate text-[11px] text-muted-foreground sm:block">{it.hint}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>

        {mentions.length > 0 && (
          <div className="flex flex-wrap gap-1 px-1.5 pb-1.5 pt-0.5">
            {mentions.map((m) => (
              <motion.span key={m.id} initial={reduce ? false : { scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] text-accent-foreground">
                <AtSign className="size-3" /> {m.label}
              </motion.span>
            ))}
          </div>
        )}

        {recording ? (
          <div role="status" aria-label="Recording" className="flex min-h-12 items-center gap-3 px-2">
            <span className="size-2 shrink-0 rounded-full bg-destructive motion-safe:animate-pulse" />
            <div dir="ltr" aria-hidden className="flex h-8 flex-1 items-center justify-between">
              {Array.from({ length: BARS }, (_, i) => (
                <motion.span key={i} className="w-[3px] rounded-full bg-primary" style={{ height: 6 }} animate={reduce ? { scaleY: 1.5 } : { scaleY: [1, 2 + ((i * 7) % 5), 1.2, 3 + ((i * 3) % 4), 1] }} transition={{ duration: 1.1 + (i % 4) * 0.15, repeat: Infinity, ease: "easeInOut", delay: i * 0.03 }} />
              ))}
            </div>
            <span className="text-xs tabular-nums text-muted-foreground">{mmss}</span>
          </div>
        ) : (
          <textarea
            ref={field}
            rows={2}
            value={text}
            role="combobox"
            aria-label="Prompt"
            aria-expanded={open}
            aria-controls={open ? `${uid}-list` : undefined}
            aria-activedescendant={open ? `${uid}-o${active}` : undefined}
            aria-autocomplete="list"
            placeholder="Ask, or type @ for sources and / for commands"
            onChange={(e) => {
              setText(e.target.value);
              setCaret(e.target.selectionStart);
              setDismissed(false);
              if (sound) playSound("type", Math.random());
            }}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
            onKeyDown={onKeyDown}
            className="block w-full resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted-foreground"
          />
        )}

        <div className="flex items-center gap-1 pt-1">
          <div className="relative">
            <button type="button" aria-haspopup="listbox" aria-expanded={modelOpen} onClick={() => { if (sound) playSound(modelOpen ? "close" : "open"); setModelOpen((o) => !o); }} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <Zap className="size-3.5 text-primary" /> {model}
              <ChevronDown className={cn("size-3 transition-transform", modelOpen && "rotate-180")} />
            </button>
            <AnimatePresence>
              {modelOpen && (
                <motion.ul role="listbox" aria-label="Model" initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={spring} onKeyDown={(e) => e.key === "Escape" && setModelOpen(false)} className="absolute bottom-full start-0 z-20 mb-2 w-44 origin-bottom-left rounded-2xl border bg-popover p-1 shadow-raised rtl:origin-bottom-right">
                  {models.map((m) => (
                    <li key={m} role="option" aria-selected={m === model}>
                      <button type="button" onClick={() => { if (sound) playSound("select"); setModel(m); setModelOpen(false); }} className="flex min-h-10 w-full items-center gap-2 rounded-xl px-2.5 text-start text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                        <span className="flex-1">{m}</span>
                        {m === model && <Check className="size-3.5 text-primary" />}
                      </button>
                    </li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
          <button type="button" aria-label={recording ? "Stop dictation" : "Start dictation"} aria-pressed={recording} onClick={toggleRecord} className={cn("ms-auto flex size-10 items-center justify-center rounded-full transition-[background-color,color,transform] active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", recording ? "bg-destructive text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
            {recording ? <Square className="size-3.5 fill-current" /> : <Mic className="size-4" />}
          </button>
          <button type="button" aria-label="Send" disabled={!text.trim() || recording} onClick={send} className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card transition-[opacity,transform] active:scale-90 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <ArrowUp className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
