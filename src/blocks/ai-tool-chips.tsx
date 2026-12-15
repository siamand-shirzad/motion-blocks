// AI tool chips: what an agent did, as compact pills you can scan in one line.
// A file edit shows its name and +added -removed counts, a search shows its
// query and hit count, a command shows what it ran. Chips that are still
// running shimmer. Hover (or focus, or tap) a chip and a detail popover springs
// up above it: a mini diff for edits, the top results for searches, the
// output for commands.
//
// Accessibility: each chip is a button with aria-expanded and aria-describedby
// pointing at its popover (role="tooltip"); Escape closes it. Shimmer stops
// under prefers-reduced-motion.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { FilePen, Search, Terminal } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type ToolChip =
  | { id: string; kind: "edit"; file: string; added: number; removed: number; running?: boolean; lines?: { type: "add" | "del" | "ctx"; text: string }[] }
  | { id: string; kind: "search"; query: string; hits: number; running?: boolean; results?: string[] }
  | { id: string; kind: "run"; command: string; running?: boolean; output?: string[]; exit?: number };

export type AiToolChipsProps = {
  chips?: ToolChip[];
  /** Milliseconds of hover before the popover opens. */
  delay?: number;
  sound?: boolean;
  className?: string;
};

const DEFAULT_CHIPS: ToolChip[] = [
  { id: "a", kind: "edit", file: "checkout.tsx", added: 12, removed: 3, lines: [
    { type: "ctx", text: "export function Checkout() {" },
    { type: "del", text: "  const total = items.reduce(sum)" },
    { type: "add", text: "  const total = items.reduce(sum, 0)" },
    { type: "add", text: "  const tax = round(total * rate)" },
  ] },
  { id: "b", kind: "search", query: "retry policy", hits: 7, results: ["payments/client.ts:42", "docs/errors.md:118", "queue/worker.ts:9"] },
  { id: "c", kind: "run", command: "npm test", exit: 0, output: ["PASS  checkout.test.tsx", "PASS  cart.test.tsx", "Tests: 24 passed"] },
  { id: "d", kind: "run", command: "npm run build", running: true, output: ["compiling 212 modules…"] },
];

const ICON = { edit: FilePen, search: Search, run: Terminal } as const;
const spring = { type: "spring", stiffness: 520, damping: 32 } as const;

function Chip({ chip, sound, delay }: { chip: ToolChip; sound: boolean; delay: number }) {
  const reduce = useReducedMotion();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const Icon = ICON[chip.kind];

  const show = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setOpen(true);
      if (sound) playSound("hover");
    }, delay);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setOpen(false);
  };

  const label =
    chip.kind === "edit" ? chip.file : chip.kind === "search" ? `“${chip.query}”` : chip.command;

  return (
    <span className="relative inline-flex" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} onKeyDown={(e) => e.key === "Escape" && hide()}>
      <button
        type="button"
        aria-expanded={open}
        aria-describedby={open ? uid : undefined}
        onClick={() => {
          if (sound) playSound("tap");
          setOpen((o) => !o);
        }}
        className={cn(
          "relative inline-flex min-h-9 max-w-full items-center gap-1.5 overflow-hidden rounded-full border bg-card px-3 text-xs shadow-card transition-[background-color,transform] hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          chip.running && "border-primary/30",
        )}
      >
        <Icon className={cn("size-3.5 shrink-0", chip.running ? "text-primary" : "text-muted-foreground")} />
        <span className={cn("truncate", chip.kind === "run" && "font-mono", chip.kind === "edit" && "font-medium")} dir="ltr">
          {label}
        </span>
        {chip.kind === "edit" && (
          <span className="flex shrink-0 gap-1 font-mono text-[11px] tabular-nums" dir="ltr">
            <span className="text-success">+{chip.added}</span>
            <span className="text-destructive">-{chip.removed}</span>
          </span>
        )}
        {chip.kind === "search" && <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{chip.hits} results</span>}
        {chip.running && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ backgroundImage: "linear-gradient(100deg, transparent 30%, color-mix(in oklab, var(--primary) 18%, transparent) 50%, transparent 70%)", backgroundSize: "250% 100%" }}
            animate={reduce ? undefined : { backgroundPositionX: ["120%", "-120%"] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
          />
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={uid}
            role="tooltip"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97, transition: { duration: 0.12 } }}
            transition={spring}
            className="absolute bottom-full start-0 z-20 mb-2 w-60 origin-bottom-left rounded-2xl border bg-popover p-3 text-popover-foreground shadow-raised rtl:origin-bottom-right"
          >
            {chip.kind === "edit" && (
              <>
                <p className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span dir="ltr">{chip.file}</span>
                  <span>{chip.running ? "Editing…" : "Edited"}</span>
                </p>
                <pre dir="ltr" className="overflow-hidden rounded-lg bg-muted/60 p-1.5 font-mono text-[11px] leading-5">
                  {(chip.lines ?? []).map((l, i) => (
                    <span key={i} className={cn("block truncate px-1", l.type === "add" && "bg-success/15 text-success", l.type === "del" && "bg-destructive/15 text-destructive", l.type === "ctx" && "text-muted-foreground")}>
                      {l.type === "add" ? "+ " : l.type === "del" ? "- " : "  "}
                      {l.text}
                    </span>
                  ))}
                </pre>
              </>
            )}
            {chip.kind === "search" && (
              <>
                <p className="mb-1.5 text-[11px] text-muted-foreground">{chip.running ? "Searching…" : `${chip.hits} results, top ${(chip.results ?? []).length}`}</p>
                <ul className="space-y-1" dir="ltr">
                  {(chip.results ?? []).map((r) => (
                    <li key={r} className="truncate rounded-md bg-muted/60 px-2 py-1 font-mono text-[11px]">
                      {r}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {chip.kind === "run" && (
              <>
                <p className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{chip.running ? "Running…" : "Finished"}</span>
                  {!chip.running && <span className={cn("tabular-nums", chip.exit ? "text-destructive" : "text-success")}>exit {chip.exit ?? 0}</span>}
                </p>
                <pre dir="ltr" className="overflow-hidden rounded-lg bg-muted/60 p-2 font-mono text-[11px] leading-5 text-muted-foreground">
                  {(chip.output ?? []).join("\n")}
                </pre>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}

export function AiToolChips({ chips = DEFAULT_CHIPS, delay = 90, sound = true, className }: AiToolChipsProps) {
  return (
    <div className={cn("flex w-80 max-w-full flex-wrap gap-2", className)} role="list" aria-label="Agent actions">
      {chips.map((c) => (
        <span key={c.id} role="listitem" className="max-w-full">
          <Chip chip={c} sound={sound} delay={delay} />
        </span>
      ))}
    </div>
  );
}
