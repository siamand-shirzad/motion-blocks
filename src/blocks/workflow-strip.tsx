// Workflow strip: where one document stands in its workflow (a purchase
// order: requested, approved, ordered, received, billed), as a strip of
// steps with an icon, a label and a detail line. States are done (check),
// partial (half-filled ring), current (soft glow) and to-do (empty ring), and
// are never colour alone. Press a step to open its detail panel underneath,
// which slides to the new step's content; press it again to close. A cancelled
// document collapses the strip into one red banner. The strip lays out in a
// row when its container is wide and as a vertical list when narrow.
// Each step is a button with aria-expanded and aria-controls; ArrowLeft/Right
// (or Up/Down) move focus between steps.

import { useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ban, Check, ClipboardCheck, FileText, PackageCheck, ShoppingCart, Wallet } from "lucide-react";

import { cn } from "@/lib/cn";

export type WorkflowState = "done" | "partial" | "current" | "todo";
export type WorkflowStep = {
  id: string;
  label: string;
  detail?: string;
  state: WorkflowState;
  icon?: ReactNode;
  /** Shown in the panel when the step is pressed. */
  info?: { who?: string; when?: string; note?: string };
};

export type WorkflowStripProps = {
  steps?: WorkflowStep[];
  /** Show the cancelled banner instead of the steps. */
  cancelled?: boolean;
  cancelledLabel?: string;
  /** auto: row when the container is wide, list when narrow. */
  layout?: "auto" | "horizontal" | "vertical";
  defaultOpen?: string | null;
  onStepPress?: (step: WorkflowStep) => void;
  bounce?: number;
  label?: string;
  className?: string;
};

export const PURCHASE_STEPS: WorkflowStep[] = [
  { id: "req", label: "Requested", detail: "PR-311", state: "done", icon: <FileText />, info: { who: "Maya Chen", when: "Dec 9, 9:14 AM", note: "Restock for the Harbor Interiors fit-out." } },
  { id: "appr", label: "Approved", detail: "by Finance", state: "done", icon: <ClipboardCheck />, info: { who: "Daniel Okafor", when: "Dec 9, 2:40 PM", note: "Within the monthly purchasing budget." } },
  { id: "order", label: "Ordered", detail: "PO-0458", state: "done", icon: <ShoppingCart />, info: { who: "Maya Chen", when: "Dec 10, 8:05 AM", note: "Sent to Gulf Gypsum Supply, 7-day lead time." } },
  { id: "recv", label: "Received", detail: "320 of 480 boards", state: "partial", icon: <PackageCheck />, info: { who: "Warehouse A", when: "Dec 14, 11:30 AM", note: "Second truck expected on Thursday." } },
  { id: "bill", label: "Billed", detail: "Awaiting invoice", state: "todo", icon: <Wallet />, info: { note: "Opens once the supplier's invoice is matched." } },
];

const RING: Record<WorkflowState, string> = {
  done: "border-success/40 bg-success/12 text-[color-mix(in_oklab,var(--success)_85%,var(--foreground))]",
  partial: "border-warning/50 bg-warning/15 text-[color-mix(in_oklab,var(--warning)_55%,var(--foreground))]",
  current: "border-primary/40 bg-primary/10 text-primary",
  todo: "border-border bg-muted/50 text-muted-foreground",
};
const STATE_WORD: Record<WorkflowState, string> = { done: "Done", partial: "In part", current: "In progress", todo: "To do" };

export function WorkflowStrip({
  steps = PURCHASE_STEPS,
  cancelled = false,
  cancelledLabel = "Cancelled purchase order · PO-0458",
  layout = "auto",
  defaultOpen = null,
  onStepPress,
  bounce = 25,
  label = "Document workflow",
  className,
}: WorkflowStripProps) {
  const [open, setOpen] = useState<string | null>(defaultOpen);
  const prevIndex = useRef(-1);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const uid = useId();
  const spring = { type: "spring" as const, stiffness: 420, damping: 36 - bounce * 0.2 };
  const openIndex = steps.findIndex((s) => s.id === open);
  const dir = openIndex >= prevIndex.current ? 1 : -1;
  const openStep = steps[openIndex];

  const row = layout === "horizontal" ? "flex-row" : layout === "vertical" ? "flex-col" : "flex-col @xl:flex-row";
  const isRowAuto = layout === "auto";

  return (
    <div className={cn("@container w-full", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        {cancelled ? (
          <motion.div
            key="cancelled"
            role="status"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={spring}
            className="flex items-center gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/[0.06] px-4 py-3.5 text-sm text-destructive"
          >
            <Ban className="size-4 shrink-0" />
            <strong className="font-semibold">{cancelledLabel}</strong>
            <span className="ms-auto text-xs opacity-80">No stock or balance effect</span>
          </motion.div>
        ) : (
          <motion.nav key="steps" aria-label={label} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="overflow-hidden rounded-2xl border bg-card shadow-card">
            <ol className={cn("flex gap-0.5 p-1.5", row)}>
              {steps.map((s, i) => {
                const isOpen = open === s.id;
                const Icon = s.state === "done" ? <Check strokeWidth={2.5} /> : s.icon;
                return (
                  <li key={s.id} className={cn("flex min-w-0 flex-1 items-center", layout === "vertical" ? "" : isRowAuto ? "@xl:gap-1" : "gap-1")}>
                    <button
                      ref={(el) => {
                        refs.current[i] = el;
                      }}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`${uid}-panel`}
                      aria-label={`${s.label}, ${STATE_WORD[s.state]}${s.detail ? `, ${s.detail}` : ""}`}
                      onClick={() => {
                        prevIndex.current = openIndex;
                        setOpen(isOpen ? null : s.id);
                        onStepPress?.(s);
                      }}
                      onKeyDown={(e) => {
                        const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
                        const next = e.key === "ArrowDown" || e.key === (rtl ? "ArrowLeft" : "ArrowRight") ? 1 : e.key === "ArrowUp" || e.key === (rtl ? "ArrowRight" : "ArrowLeft") ? -1 : 0;
                        if (!next) return;
                        e.preventDefault();
                        refs.current[(i + next + steps.length) % steps.length]?.focus();
                      }}
                      className="relative flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-xl px-2 py-1 text-start outline-none transition-colors hover:bg-muted/70 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {isOpen && <motion.span layoutId={`${uid}-sel`} transition={spring} className="absolute inset-0 rounded-xl bg-accent/70" />}
                      <span className={cn("relative grid size-8 shrink-0 place-items-center rounded-full border [&_svg]:size-4", RING[s.state])}>
                        {s.state === "partial" && (
                          <svg aria-hidden viewBox="0 0 32 32" className="absolute inset-[-1px] !size-[calc(100%+2px)] -rotate-90">
                            <motion.circle cx="16" cy="16" r="15" fill="none" stroke="currentColor" strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: 0.66 }} transition={{ duration: 0.9, ease: "easeOut" }} />
                          </svg>
                        )}
                        {s.state === "current" && <span aria-hidden className="absolute -inset-1 rounded-full border border-primary/40 motion-safe:animate-ping [animation-duration:2.4s]" />}
                        {Icon}
                      </span>
                      <span className="relative min-w-0">
                        <span className={cn("block truncate text-sm font-medium", s.state === "todo" && "text-muted-foreground")}>{s.label}</span>
                        {s.detail && <span className="block truncate text-xs text-muted-foreground">{s.detail}</span>}
                      </span>
                    </button>
                    {i < steps.length - 1 && layout !== "vertical" && (
                      <span aria-hidden className={cn("h-px w-4 shrink-0", isRowAuto && "hidden @xl:block", steps[i + 1].state === "todo" ? "bg-border" : "bg-success/50")} />
                    )}
                  </li>
                );
              })}
            </ol>
            <AnimatePresence initial={false}>
              {openStep && (
                <motion.div
                  id={`${uid}-panel`}
                  role="region"
                  aria-label={`${openStep.label} details`}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={spring}
                  className="overflow-hidden border-t bg-muted/30"
                >
                  <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                    <motion.div
                      key={openStep.id}
                      initial={{ opacity: 0, x: 24 * dir }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -24 * dir }}
                      transition={spring}
                      className="grid gap-x-6 gap-y-1 px-4 py-3 text-sm @md:grid-cols-[auto_auto_1fr]"
                    >
                      <p><span className="text-muted-foreground">Status </span><span className="font-medium">{STATE_WORD[openStep.state]}</span></p>
                      {openStep.info?.who && <p><span className="text-muted-foreground">By </span><span className="font-medium">{openStep.info.who}</span>{openStep.info.when && <span className="text-muted-foreground"> · {openStep.info.when}</span>}</p>}
                      {openStep.info?.note && <p className="text-muted-foreground @md:col-start-3">{openStep.info.note}</p>}
                    </motion.div>
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.nav>
        )}
      </AnimatePresence>
    </div>
  );
}
