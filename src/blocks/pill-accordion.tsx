// Pill accordion: a stack of rounded pills that each open into a card. The
// opened pill softens its corners, lifts onto the card surface and pours its
// answer out with a springy height change while the pills below make room.
// The chevron spins inside a chip that fills with the primary colour. Headers
// are buttons with aria-expanded / aria-controls; panels are labelled regions.

import { useId, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/cn";

export type PillAccordionItem = { id: string; title: string; content: ReactNode };

export type PillAccordionProps = {
  items?: PillAccordionItem[];
  /** Let several pills stay open at once. */
  multiple?: boolean;
  defaultOpen?: string[];
  /** Corner radius of an open card in px (closed pills are fully round). */
  corner?: number;
  /** Spring liveliness, 0 to 100. */
  bounce?: number;
  className?: string;
};

const DEFAULT_ITEMS: PillAccordionItem[] = [
  { id: "plans", title: "Can I switch plans later?", content: "Yes. Upgrades apply right away and are prorated; downgrades take effect at the end of your billing cycle." },
  { id: "seats", title: "How are seats counted?", content: "Only active members count. Guests and people you've removed are free, and you can reassign a seat at any time." },
  { id: "refund", title: "Do you offer refunds?", content: "Annual plans can be refunded in full within 30 days. Monthly plans can be cancelled whenever you like." },
];

const PILL_HEIGHT = 52;

export function PillAccordion({ items = DEFAULT_ITEMS, multiple = false, defaultOpen = ["plans"], corner = 20, bounce = 30, className }: PillAccordionProps) {
  const base = useId();
  const [open, setOpen] = useState<string[]>(defaultOpen);
  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.4 };

  const toggle = (id: string) =>
    setOpen((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : multiple ? [...cur, id] : [id]));

  return (
    <div className={cn("flex w-full max-w-sm flex-col gap-2", className)}>
      {items.map((item) => {
        const isOpen = open.includes(item.id);
        const headId = `${base}-${item.id}-h`;
        const panelId = `${base}-${item.id}-p`;
        return (
          <motion.div
            key={item.id}
            transition={spring}
            initial={false}
            animate={{ borderRadius: isOpen ? corner : PILL_HEIGHT / 2 }}
            className={cn(
              "overflow-hidden border transition-[background-color,box-shadow] duration-300",
              isOpen ? "bg-card shadow-raised" : "bg-muted/60 hover:bg-muted",
            )}
          >
            <button
              id={headId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => toggle(item.id)}
              style={{ height: PILL_HEIGHT, borderRadius: PILL_HEIGHT / 2 }}
              className="flex w-full select-none items-center gap-3 ps-5 pe-2 text-start text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
            >
              <span className="flex-1">{item.title}</span>
              <motion.span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
                  isOpen ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground shadow-card",
                )}
                initial={false}
                animate={{ rotate: isOpen ? 180 : 0 }}
                transition={spring}
              >
                <ChevronDown className="size-4" />
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key="panel"
                  id={panelId}
                  role="region"
                  aria-labelledby={headId}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={spring}
                >
                  <motion.div
                    initial={{ y: -6, filter: "blur(4px)" }}
                    animate={{ y: 0, filter: "blur(0px)" }}
                    exit={{ y: -6, filter: "blur(4px)" }}
                    transition={spring}
                    className="px-5 pb-4 text-sm leading-relaxed text-muted-foreground"
                  >
                    {item.content}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </div>
  );
}
