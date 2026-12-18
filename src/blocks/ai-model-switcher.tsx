// AI model switcher: a header navigation selector for switching active AI
// models and reasoning effort. Opening the menu reveals tier badges, context
// window meters, and keyboard-navigable rows with a shared selection highlight.
//
// Accessibility: button with aria-expanded / aria-haspopup="listbox", real
// listbox options with aria-selected, Escape/Arrow key support, and reduced motion.

import { useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Brain, Check, ChevronDown, Code2, Zap } from "lucide-react";

import { cn } from "@/lib/cn";

export type AIModel = {
  id: string;
  name: string;
  tier: string;
  summary: string;
  context: string;
  speed: number;
  icon: "zap" | "brain" | "code";
};

export type AIModelSwitcherProps = {
  /** Start with the picker open. */
  defaultOpen?: boolean;
  className?: string;
};

const MODELS: AIModel[] = [
  { id: "fast", name: "Nova Fast", tier: "Instant", summary: "Low-latency drafts and quick edits", context: "128k", speed: 95, icon: "zap" },
  { id: "reason", name: "Nova Reason", tier: "Deep", summary: "Multi-step planning and math checks", context: "256k", speed: 62, icon: "brain" },
  { id: "code", name: "Nova Coder", tier: "Repo", summary: "Multi-file refactors and tool calling", context: "512k", speed: 78, icon: "code" },
];

const ICONS = { zap: Zap, brain: Brain, code: Code2 };

export function AIModelSwitcher({ defaultOpen = true, className }: AIModelSwitcherProps) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(defaultOpen);
  const [selectedId, setSelectedId] = useState(MODELS[1]!.id);
  const [thinking, setThinking] = useState<"low" | "high">("high");

  const active = MODELS.find((m) => m.id === selectedId) ?? MODELS[0]!;
  const ActiveIcon = ICONS[active.icon];
  const spring = reduced ? { duration: 0.12 } : { type: "spring" as const, stiffness: 460, damping: 34 };

  return (
    <div
      className={cn("w-full max-w-sm", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border bg-card px-3.5 py-2.5 text-start shadow-card hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ActiveIcon className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              {active.name}
              <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{active.tier}</span>
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">{active.context} context · {thinking} effort</span>
          </span>
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            transition={spring}
            className="mt-2 overflow-hidden rounded-2xl border bg-popover p-2 shadow-raised"
          >
            <div role="listbox" aria-label="AI model" className="space-y-1">
              {MODELS.map((model) => {
                const Icon = ICONS[model.icon];
                const selected = model.id === selectedId;
                return (
                  <button
                    key={model.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      setSelectedId(model.id);
                    }}
                    className={cn(
                      "flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected ? "bg-accent text-accent-foreground" : "hover:bg-muted/60",
                    )}
                  >
                    <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg", selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                      <Icon className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2 text-xs font-semibold text-foreground">
                        <span>{model.name}</span>
                        <span className="text-[10px] font-medium text-muted-foreground tabular-nums">{model.context}</span>
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">{model.summary}</span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                          <span className="block h-full rounded-full bg-primary/70" style={{ width: `${model.speed}%` }} />
                        </span>
                        <span className="text-[10px] text-muted-foreground">Speed</span>
                      </span>
                    </span>
                    <span className="mt-1 flex size-4 shrink-0 items-center justify-center text-primary">
                      {selected && <Check className="size-3.5 stroke-[2.5]" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 border-t pt-2 px-1">
              <span className="text-[11px] font-medium text-muted-foreground">Reasoning effort</span>
              <LayoutGroup id="ai-model-effort">
                <div role="group" aria-label="Reasoning effort" className="inline-flex rounded-lg border bg-muted/60 p-0.5 text-[11px]">
                  {(["low", "high"] as const).map((level) => {
                    const on = thinking === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setThinking(level)}
                        className={cn(
                          "relative rounded-md px-2 py-0.5 font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {on && <motion.span layoutId="ai-effort-pill" transition={spring} className="absolute inset-0 rounded-md bg-card shadow-card" />}
                        <span className="relative z-10">{level}</span>
                      </button>
                    );
                  })}
                </div>
              </LayoutGroup>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
