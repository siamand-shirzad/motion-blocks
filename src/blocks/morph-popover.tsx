// Morph popover: the trigger itself becomes the popover. Pressing
// "Feedback" grows the pill into a panel (shape, size and corners all on one
// spring) while the label cross-fades into the form, and sending shrinks it
// into a brief "Thanks" chip before it settles back into the pill. Nothing
// pops up from elsewhere: it is one surface, anchored at the edge you choose.
// Opening focuses the text box; Escape, a press outside, or Cancel close it
// and return focus to the trigger. The rating is a radio group. The panel
// keeps its anchor edge in RTL because it uses logical start and end.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";
import { Check, MessageSquareText } from "lucide-react";

import { cn } from "@/lib/cn";

type Phase = "closed" | "open" | "sent";

export type MorphPopoverProps = {
  label?: string;
  title?: string;
  placeholder?: string;
  ratings?: string[];
  /** Which edge of the trigger stays put while it grows. */
  anchor?: "start" | "center" | "end";
  /** How lively the shape lands, 0 (none) to 100. */
  bounce?: number;
  /** Corner radius of the open panel in px (the trigger is a full pill). */
  corner?: number;
  onSend?: (feedback: { text: string; rating: string | null }) => void;
  className?: string;
};

export function MorphPopover({
  label = "Feedback",
  title = "How's the new editor?",
  placeholder = "Ideas, bugs, praise…",
  ratings = ["Bad", "Okay", "Good", "Great"],
  anchor = "center",
  bounce = 25,
  corner = 18,
  onSend,
  className,
}: MorphPopoverProps) {
  const [phase, setPhase] = useState<Phase>("closed");
  const [text, setText] = useState("");
  const [rating, setRating] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const group = useId();
  const surface = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const refocus = useRef(false);
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 34 - bounce * 0.2 };
  const fade = { initial: { opacity: 0, scale: 0.96, filter: "blur(4px)" }, animate: { opacity: 1, scale: 1, filter: "blur(0px)" }, exit: { opacity: 0, scale: 0.96, filter: "blur(4px)" }, transition: { duration: reduced ? 0 : 0.16 } };

  const close = (focusTrigger = true) => {
    refocus.current = focusTrigger;
    setPhase("closed");
  };

  useEffect(() => {
    if (phase === "open") area.current?.focus();
    if (phase === "closed" && refocus.current) {
      refocus.current = false;
      trigger.current?.focus();
    }
    if (phase === "sent") {
      const t = window.setTimeout(() => close(true), 1400);
      return () => window.clearTimeout(t);
    }
    if (phase !== "open") return;
    const outside = (e: PointerEvent) => {
      if (!surface.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [phase]);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    onSend?.({ text, rating });
    setText("");
    setRating(null);
    setPhase("sent");
  };

  const pos = anchor === "start" ? "start-0" : anchor === "end" ? "end-0" : "left-1/2 w-0 justify-center";
  return (
    <LayoutGroup id={group}>
      {/* The in-flow footprint is the closed pill; the surface grows over the page from it. */}
      <div className={cn("relative inline-flex h-10", className)}>
        <span aria-hidden className="invisible flex items-center gap-2 px-4 text-sm font-medium">
          <MessageSquareText className="size-4" />
          {label}
        </span>
        <div className={cn("absolute top-0 z-20 flex", pos)}>
          <motion.div
            ref={surface}
            layout
            transition={spring}
            style={{ borderRadius: phase === "open" ? corner : 20 }}
            className={cn("overflow-hidden border shadow-raised", phase === "closed" ? "bg-card" : phase === "sent" ? "bg-success text-primary-foreground" : "bg-popover")}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {phase === "closed" && (
                <motion.button
                  key="trigger"
                  ref={trigger}
                  layout="position"
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={false}
                  onClick={() => setPhase("open")}
                  className="flex h-10 items-center gap-2 px-4 text-sm font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
                  {...fade}
                >
                  <MessageSquareText className="size-4 text-muted-foreground" aria-hidden />
                  {label}
                </motion.button>
              )}
              {phase === "open" && (
                <motion.form
                  key="panel"
                  layout="position"
                  role="dialog"
                  aria-label={title}
                  onSubmit={send}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.stopPropagation();
                      close();
                    }
                  }}
                  className="flex w-72 flex-col gap-3 p-3"
                  {...fade}
                >
                  <p className="text-sm font-semibold">{title}</p>
                  <div role="radiogroup" aria-label="Rating" className="flex rounded-lg bg-muted p-0.5">
                    {ratings.map((r) => (
                      <button
                        key={r}
                        type="button"
                        role="radio"
                        aria-checked={rating === r}
                        onClick={() => setRating(r)}
                        className={cn("relative h-8 flex-1 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", rating === r ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
                      >
                        {rating === r && <motion.span layoutId="rating" transition={spring} className="absolute inset-0 rounded-md bg-card shadow-card" />}
                        <span className="relative">{r}</span>
                      </button>
                    ))}
                  </div>
                  <textarea
                    ref={area}
                    aria-label="Your feedback"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={placeholder}
                    rows={3}
                    className="resize-none rounded-lg border bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground/70 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => close()} className="h-10 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!text.trim() && !rating}
                      className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card transition-opacity disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      Send
                    </button>
                  </div>
                </motion.form>
              )}
              {phase === "sent" && (
                <motion.div key="sent" layout="position" role="status" className="flex h-10 items-center gap-2 px-4 text-sm font-medium whitespace-nowrap" {...fade}>
                  <Check className="size-4" strokeWidth={3} aria-hidden />
                  Thanks!
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </LayoutGroup>
  );
}
