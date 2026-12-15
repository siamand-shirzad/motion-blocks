// AI code block: a code listing an agent produced, with a Code / Diff toggle.
// "Code" shows the final file with line numbers; "Diff" shows the unified diff
// with added and removed lines tinted and a +/- gutter. A copy button swaps its
// icon for a tick (copying the listing, or the diff as plain +/- text, to
// match the view). Colouring is a tiny hand-written tokenizer (comments,
// strings, keywords, numbers, calls) that maps to theme tokens only, so it
// follows light and dark. Code always renders left-to-right.

import { Fragment, useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Check, Copy } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type DiffLine = { type: "ctx" | "add" | "del"; text: string };

export const SAMPLE_DIFF: DiffLine[] = [
  { type: "ctx", text: "export async function summarise(ticket: Ticket) {" },
  { type: "del", text: "  const res = await model.run(ticket.body);" },
  { type: "add", text: "  const context = await memory.recall(ticket.customerId, 5);" },
  { type: "add", text: "  const res = await model.run(ticket.body, { context, retries: 2 });" },
  { type: "ctx", text: "  // Keep the summary short enough for a push notification" },
  { type: "del", text: "  return res.text;" },
  { type: "add", text: "  return res.text.slice(0, 140).trim();" },
  { type: "ctx", text: "}" },
];

const KEYWORDS = new Set(["export", "async", "function", "const", "let", "return", "await", "if", "else", "import", "from", "new", "type", "for", "of"]);
const TOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\()|([A-Za-z_$][\w$]*)/g;

function colour(line: string) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of line.matchAll(TOKEN)) {
    if (m.index > last) out.push(line.slice(last, m.index));
    const [txt, comment, str, num, call, word] = m;
    let cls = "";
    if (comment) cls = "italic text-muted-foreground";
    else if (str) cls = "text-success";
    else if (num) cls = "text-chart-3";
    else if (call) cls = "text-primary";
    else if (word && KEYWORDS.has(word)) cls = "text-chart-4";
    out.push(cls ? <span key={m.index} className={cls}>{txt}</span> : <Fragment key={m.index}>{txt}</Fragment>);
    last = m.index + txt.length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

export type AiCodeBlockProps = {
  diff?: DiffLine[];
  filename?: string;
  defaultView?: "code" | "diff";
  /** Font size in px. */
  fontSize?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiCodeBlock({ diff = SAMPLE_DIFF, filename = "summarise.ts", defaultView = "code", fontSize = 12.5, corner = 16, sound = true, className }: AiCodeBlockProps) {
  const [view, setView] = useState<"code" | "diff">(defaultView);
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const code = diff.filter((l) => l.type !== "del");
  const lines = view === "code" ? code : diff;
  const added = diff.filter((l) => l.type === "add").length;
  const removed = diff.filter((l) => l.type === "del").length;

  const copy = async () => {
    const text = view === "code" ? code.map((l) => l.text).join("\n") : diff.map((l) => (l.type === "add" ? "+ " : l.type === "del" ? "- " : "  ") + l.text).join("\n");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* clipboard can be blocked in iframes; still show the tick */
    }
    if (sound) playSound("success");
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  };

  let oldNo = 0, newNo = 0;
  return (
    <div style={{ borderRadius: corner }} className={cn("w-full max-w-lg overflow-hidden border bg-card shadow-card", className)}>
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground" dir="ltr">{filename}</span>
        <LayoutGroup id="code-toggle">
          <div role="tablist" aria-label="View" className="flex rounded-full bg-muted p-0.5">
            {(["code", "diff"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                type="button"
                aria-selected={view === v}
                onClick={() => {
                  if (v !== view && sound) playSound("select");
                  setView(v);
                }}
                className={cn("relative flex min-h-8 items-center rounded-full px-3 text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", view === v ? "text-foreground" : "text-muted-foreground")}
              >
                {view === v && <motion.span layoutId="code-pill" transition={{ type: "spring", stiffness: 520, damping: 36 }} className="absolute inset-0 rounded-full bg-card shadow-card" />}
                <span className="relative">{v}</span>
              </button>
            ))}
          </div>
        </LayoutGroup>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? "Copied" : "Copy code"}
          className="flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={copied ? "ok" : "cp"} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ type: "spring", stiffness: 600, damping: 28 }}>
              {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>
      <motion.pre layout="size" dir="ltr" style={{ fontSize }} className="overflow-x-auto py-2 font-mono leading-6" aria-label={view === "code" ? "Code listing" : `Diff: ${added} added, ${removed} removed`}>
        <code className="block min-w-max">
          {lines.map((l, i) => {
            if (l.type !== "add") oldNo++;
            if (l.type !== "del") newNo++;
            const no = view === "code" ? i + 1 : l.type === "del" ? oldNo : newNo;
            return (
              <motion.div
                key={`${view}-${i}`}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.025, type: "spring", stiffness: 420, damping: 34 }}
                className={cn("flex px-0", view === "diff" && l.type === "add" && "bg-success/12", view === "diff" && l.type === "del" && "bg-destructive/10")}
              >
                <span className="w-9 shrink-0 select-none pe-2 text-end tabular-nums text-muted-foreground/60">{no}</span>
                {view === "diff" && (
                  <span className={cn("w-4 shrink-0 select-none text-center", l.type === "add" && "text-success", l.type === "del" && "text-destructive")}>{l.type === "add" ? "+" : l.type === "del" ? "−" : ""}</span>
                )}
                <span className="whitespace-pre pe-4 ps-1">{colour(l.text)}</span>
              </motion.div>
            );
          })}
        </code>
      </motion.pre>
      {view === "diff" && (
        <div className="flex gap-3 border-t px-3 py-1.5 text-[11px] tabular-nums">
          <span className="text-success">+{added}</span>
          <span className="text-destructive">−{removed}</span>
        </div>
      )}
    </div>
  );
}
