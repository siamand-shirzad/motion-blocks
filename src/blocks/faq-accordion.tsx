// FAQ accordion: a classic question list separated by hairlines. A soft
// highlight glides between rows as the pointer moves down the list; pressing a
// question turns its plus into a minus (one bar swings flat) and unrolls the
// answer, whose words rise in with a light stagger. Optional two-digit
// numbers sit at the inline start. Headers are buttons with aria-expanded and
// aria-controls; answers are labelled regions.

import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type FaqItem = { q: string; a: string };

export type FaqAccordionProps = {
  items?: FaqItem[];
  multiple?: boolean;
  defaultOpen?: number[];
  showNumbers?: boolean;
  /** Spring liveliness, 0 to 100. */
  bounce?: number;
  className?: string;
};

const DEFAULT_ITEMS: FaqItem[] = [
  { q: "How long does delivery take?", a: "Most orders arrive in 2–4 working days. Express delivery reaches major cities the next day." },
  { q: "Can I return an order?", a: "Yes, within 30 days. Print the prepaid label from your account and drop the parcel at any pickup point." },
  { q: "Do you ship internationally?", a: "We ship to 42 countries. Duties are calculated at checkout, so there are no surprises at the door." },
  { q: "How do I track my parcel?", a: "You'll get a tracking link by email as soon as your order leaves the warehouse." },
];

export function FaqAccordion({ items = DEFAULT_ITEMS, multiple = false, defaultOpen = [0], showNumbers = true, bounce = 20, className }: FaqAccordionProps) {
  const base = useId();
  const [open, setOpen] = useState<number[]>(defaultOpen);
  const [hover, setHover] = useState<number | null>(null);
  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.38 };

  const toggle = (i: number) => setOpen((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : multiple ? [...cur, i] : [i]));

  return (
    <div className={cn("w-full max-w-md", className)} onPointerLeave={() => setHover(null)}>
      {items.map((item, i) => {
        const isOpen = open.includes(i);
        const headId = `${base}-h${i}`;
        const panelId = `${base}-p${i}`;
        return (
          <div key={item.q} className="relative border-b last:border-b-0">
            {hover === i && (
              <motion.span
                layoutId={`${base}-hover`}
                aria-hidden
                className="absolute inset-x-0 inset-y-1 rounded-lg bg-muted"
                transition={{ type: "spring", bounce: 0.15, visualDuration: 0.25 }}
              />
            )}
            <h3 className="relative m-0">
              <button
                id={headId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(i)}
                onPointerEnter={() => setHover(i)}
                className="flex min-h-12 w-full select-none items-center gap-3 rounded-lg px-3 text-start text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {showNumbers && (
                  <span dir="ltr" className={cn("w-5 text-xs tabular-nums transition-colors", isOpen ? "text-primary" : "text-muted-foreground")}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                )}
                <span className="flex-1 py-2">{item.q}</span>
                <span aria-hidden className={cn("relative size-4 shrink-0 transition-colors", isOpen ? "text-primary" : "text-muted-foreground")}>
                  <span className="absolute inset-x-0 top-1/2 h-[1.5px] -translate-y-1/2 rounded-full bg-current" />
                  <motion.span
                    className="absolute inset-y-0 left-[calc(50%-0.75px)] w-[1.5px] rounded-full bg-current"
                    initial={false}
                    animate={{ rotate: isOpen ? 90 : 0, opacity: isOpen ? 0 : 1 }}
                    transition={spring}
                  />
                </span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key="a"
                  id={panelId}
                  role="region"
                  aria-labelledby={headId}
                  initial={{ height: 0 }}
                  animate={{ height: "auto" }}
                  exit={{ height: 0, transition: { ...spring, visualDuration: 0.28 } }}
                  transition={spring}
                  className="relative overflow-hidden"
                >
                  <p className={cn("pb-4 pe-8 text-sm leading-relaxed text-muted-foreground", showNumbers ? "ps-11" : "ps-3")}>
                    {item.a.split(" ").map((word, w) => (
                      <motion.span
                        key={w}
                        className="inline-block whitespace-pre"
                        initial={{ opacity: 0, y: 5, filter: "blur(3px)" }}
                        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                        exit={{ opacity: 0, transition: { duration: 0.1 } }}
                        transition={{ duration: 0.28, delay: 0.04 + w * 0.012 }}
                      >
                        {word}{" "}
                      </motion.span>
                    ))}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
