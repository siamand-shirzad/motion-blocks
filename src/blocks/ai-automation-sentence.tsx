// AI automation sentence: an automation written as a plain sentence whose key
// words are editable chips: "When [a new invoice arrives] and [amount > 1,000],
// then [notify Dana] via [chat]". Each chip opens a small option popover
// (listbox: arrows, Enter, Escape, type-free). Picking an option changes the
// chip, and because every word is a layout-animated element the rest of the
// sentence glides to its new place instead of jumping. The condition can be
// removed and added back, which re-flows the line too. "Run a test" shows what
// the rule would do. Sentence reads naturally in RTL as the words are plain text.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { ChevronDown, FlaskConical, Plus, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

type Slot = "trigger" | "cond" | "who" | "channel";
const OPTIONS: Record<Slot, string[]> = {
  trigger: ["a new invoice arrives", "a payment is received", "a ticket escalates", "a contract is signed"],
  cond: ["amount > 1,000", "amount > 10,000", "the customer is new", "priority is high"],
  who: ["notify Dana", "notify the finance team", "assign to Leo", "email the customer"],
  channel: ["chat", "email", "SMS", "push"],
};
const SLOT_LABEL: Record<Slot, string> = { trigger: "Trigger", cond: "Condition", who: "Action", channel: "Channel" };

function Chip({ slot, value, open, onOpen, onClose, onPick, sound }: { slot: Slot; value: string; open: boolean; onOpen: () => void; onClose: () => void; onPick: (v: string) => void; sound: boolean }) {
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  }, [open]);
  const key = (e: React.KeyboardEvent) => {
    const items = [...(list.current?.querySelectorAll<HTMLElement>("[role=option]") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") items[(i + 1) % items.length]?.focus();
    else if (e.key === "ArrowUp") items[(i - 1 + items.length) % items.length]?.focus();
    else if (e.key === "Escape") {
      onClose();
      btn.current?.focus();
    } else if (e.key === "Tab") onClose();
    else return;
    if (e.key !== "Tab") e.preventDefault();
  };
  return (
    <motion.span layout="position" transition={{ type: "spring", stiffness: 500, damping: 36 }} className="relative inline-block">
      <button
        ref={btn}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${SLOT_LABEL[slot]}: ${value}. Change`}
        onClick={() => (open ? onClose() : onOpen())}
        className={cn(
          "inline-flex min-h-9 items-center gap-1 rounded-xl border px-2.5 text-sm font-medium shadow-card transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          open ? "border-primary/50 bg-accent text-accent-foreground" : "bg-card hover:bg-muted",
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={value} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ type: "spring", stiffness: 520, damping: 34 }}>{value}</motion.span>
        </AnimatePresence>
        <ChevronDown className={cn("size-3.5 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            ref={list}
            role="listbox"
            aria-label={SLOT_LABEL[slot]}
            onKeyDown={key}
            initial={{ opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 560, damping: 32 }}
            style={{ transformOrigin: "top" }}
            className="absolute start-0 top-full z-30 mt-1.5 w-max min-w-full max-w-[16rem] rounded-2xl border bg-popover p-1 shadow-raised"
          >
            {OPTIONS[slot].map((o) => (
              <li
                key={o}
                role="option"
                tabIndex={-1}
                aria-selected={o === value}
                onClick={() => {
                  if (sound) playSound("select");
                  onPick(o);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (sound) playSound("select");
                    onPick(o);
                    btn.current?.focus();
                  }
                }}
                className={cn("flex min-h-10 cursor-pointer items-center rounded-xl px-2.5 text-sm outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50", o === value && "font-semibold text-primary")}
              >
                {o}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </motion.span>
  );
}

export type AiAutomationSentenceProps = {
  /** Corner radius in px. */
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiAutomationSentence({ corner = 20, sound = true, className }: AiAutomationSentenceProps) {
  const [v, setV] = useState<Record<Slot, string>>({ trigger: OPTIONS.trigger[0], cond: OPTIONS.cond[0], who: OPTIONS.who[0], channel: OPTIONS.channel[0] });
  const [hasCond, setHasCond] = useState(true);
  const [open, setOpen] = useState<Slot | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const play = (n: Parameters<typeof playSound>[0]) => sound && playSound(n);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const chip = (slot: Slot) => (
    <Chip
      slot={slot}
      value={v[slot]}
      open={open === slot}
      sound={sound}
      onOpen={() => {
        play("open");
        setOpen(slot);
      }}
      onClose={() => setOpen(null)}
      onPick={(o) => {
        setV((s) => ({ ...s, [slot]: o }));
        setOpen(null);
        setResult(null);
      }}
    />
  );
  const word = (w: string) => <motion.span layout="position" transition={{ type: "spring", stiffness: 500, damping: 36 }} className="text-muted-foreground">{w}</motion.span>;

  return (
    <div ref={root} style={{ borderRadius: corner }} className={cn("w-full max-w-md border bg-card p-4 shadow-card", className)}>
      <div className="mb-2 text-xs font-medium text-muted-foreground">Automation · Draft</div>
      <LayoutGroup>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2.5 text-sm leading-9">
          {word("When")}
          {chip("trigger")}
          <AnimatePresence initial={false} mode="popLayout">
            {hasCond && (
              <motion.span key="cond" layout="position" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ type: "spring", stiffness: 500, damping: 34 }} className="inline-flex flex-wrap items-center gap-2">
                {word("and")}
                {chip("cond")}
                <button
                  type="button"
                  aria-label="Remove condition"
                  onClick={() => {
                    play("delete");
                    setHasCond(false);
                    setOpen((o) => (o === "cond" ? null : o));
                  }}
                  className="-ms-1 flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <X className="size-3.5" />
                </button>
              </motion.span>
            )}
          </AnimatePresence>
          {word(", then")}
          {chip("who")}
          {word("via")}
          {chip("channel")}
          {!hasCond && (
            <motion.button
              layout="position"
              type="button"
              onClick={() => {
                play("pop");
                setHasCond(true);
              }}
              className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-dashed px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <Plus className="size-3.5" /> Add condition
            </motion.button>
          )}
        </div>
      </LayoutGroup>
      <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3">
        <p className="min-h-5 text-xs text-muted-foreground" aria-live="polite">{result ?? "Click any highlighted words to change them."}</p>
        <button
          type="button"
          onClick={() => {
            play("success");
            setResult(`Test passed: ${v.who} via ${v.channel}${hasCond ? `, when ${v.cond}` : ""}.`);
          }}
          className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border bg-card px-3 text-xs font-medium shadow-card transition-transform hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <FlaskConical className="size-3.5" /> Run a test
        </button>
      </div>
    </div>
  );
}
