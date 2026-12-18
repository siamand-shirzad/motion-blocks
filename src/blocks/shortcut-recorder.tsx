// Shortcut recorder: an app preferences control for binding keyboard shortcuts.
// Press Record and type a chord (or choose a preset) to see keycaps spring into
// place, with conflict detection against reserved app bindings.
//
// Accessibility: real buttons, focusable capture region, clear Escape-to-cancel
// hint, and polite live region announcing the recorded combination.

import { useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Keyboard, RotateCcw, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type ShortcutRecorderProps = {
  /** Action label shown next to the binding. */
  actionLabel?: string;
  /** Default keycap list. */
  defaultKeys?: string[];
  className?: string;
};

const RESERVED: Record<string, string> = {
  "⌘+K": "Command menu",
  "⌘+S": "Save document",
};

const PRESETS: string[][] = [
  ["⌘", "⇧", "P"],
  ["⌘", "J"],
  ["⌘", "K"],
];

function normalizeKey(e: KeyboardEvent): string[] | null {
  if (e.key === "Escape" || e.key === "Tab") return null;
  if (["Meta", "Control", "Alt", "Shift"].includes(e.key)) return null;
  const parts: string[] = [];
  if (e.metaKey || e.ctrlKey) parts.push("⌘");
  if (e.altKey) parts.push("⌥");
  if (e.shiftKey) parts.push("⇧");
  const main = e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  parts.push(main);
  return parts;
}

export function ShortcutRecorder({ actionLabel = "Quick switch", defaultKeys = ["⌘", "⇧", "P"], className }: ShortcutRecorderProps) {
  const reduced = useReducedMotion();
  const [keys, setKeys] = useState<string[]>(defaultKeys);
  const [recording, setRecording] = useState(false);

  const chord = keys.join("+");
  const conflict = RESERVED[chord];

  const spring = reduced ? { duration: 0.12 } : { type: "spring" as const, stiffness: 460, damping: 32 };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!recording) return;
    e.preventDefault();
    if (e.key === "Escape") {
      setRecording(false);
      return;
    }
    const next = normalizeKey(e);
    if (next) {
      setKeys(next);
      setRecording(false);
    }
  };

  return (
    <div className={cn("w-full max-w-sm rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Keyboard className="size-4 text-primary" />
          <span className="text-sm font-semibold tracking-tight">{actionLabel}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setKeys(defaultKeys);
            setRecording(false);
          }}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RotateCcw className="size-3" />
          Reset
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRecording((r) => !r)}
          onKeyDown={handleKeyDown}
          aria-pressed={recording}
          className={cn(
            "flex h-12 flex-1 items-center justify-between gap-2 rounded-xl border px-3 text-start transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            recording ? "border-primary bg-primary/5" : "bg-background hover:bg-muted/50",
          )}
        >
          {recording ? (
            <span className="flex items-center gap-2 text-xs font-medium text-primary">
              <span className="size-2 rounded-full bg-primary" />
              Press a key combination…
            </span>
          ) : keys.length ? (
            <span className="flex items-center gap-1.5" dir="ltr">
              <AnimatePresence initial={false}>
                {keys.map((cap, idx) => (
                  <motion.kbd
                    key={`${chord}-${idx}`}
                    initial={reduced ? { opacity: 0 } : { scale: 0.75, y: 4, opacity: 0 }}
                    animate={reduced ? { opacity: 1 } : { scale: 1, y: 0, opacity: 1 }}
                    transition={{ ...spring, delay: reduced ? 0 : idx * 0.03 }}
                    className="inline-flex min-w-[1.75rem] items-center justify-center rounded-lg border bg-card px-2 py-1 font-mono text-xs font-semibold text-foreground shadow-card"
                  >
                    {cap}
                  </motion.kbd>
                ))}
              </AnimatePresence>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Unassigned · click to record</span>
          )}
          <span className="text-[11px] font-medium text-muted-foreground">{recording ? "Esc" : "Record"}</span>
        </button>

        {keys.length > 0 && (
          <button
            type="button"
            aria-label="Clear shortcut"
            onClick={() => {
              setKeys([]);
              setRecording(false);
            }}
            className="flex size-12 shrink-0 items-center justify-center rounded-xl border bg-background text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {conflict && (
        <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-warning/15 px-2.5 py-1.5 text-xs text-warning">
          <AlertTriangle className="size-3.5 shrink-0" />
          <span>Already bound to {conflict}</span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-muted-foreground">Try:</span>
        {PRESETS.map((preset) => {
          const label = preset.join(" ");
          return (
            <button
              key={label}
              type="button"
              onClick={() => {
                setKeys(preset);
                setRecording(false);
              }}
              className="rounded-lg border bg-muted/50 px-2 py-0.5 font-mono text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              dir="ltr"
            >
              {label}
            </button>
          );
        })}
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {recording ? "Recording shortcut" : keys.length ? `Shortcut set to ${keys.join(" ")}` : "Shortcut cleared"}
      </p>
    </div>
  );
}
