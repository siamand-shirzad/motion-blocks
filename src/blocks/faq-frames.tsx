// FAQ frames: each question sits in its own card. Pressing one opens its
// answer and snaps a viewfinder frame onto it: four corner brackets fly in
// from outside and lock onto the card's corners with a spring, while the other
// questions step back and dim. Press again (or Escape) to close. Headers are
// buttons with aria-expanded / aria-controls; the brackets are decoration only
// and symmetric, so they need no RTL handling.

import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type FaqFrameItem = { q: string; a: string };

export type FaqFramesProps = {
  items?: FaqFrameItem[];
  defaultOpen?: number | null;
  /** Length of each corner bracket in px. */
  bracket?: number;
  /** Card corner radius in px. */
  corner?: number;
  /** Spring liveliness, 0 to 100. */
  bounce?: number;
  className?: string;
};

const DEFAULT_ITEMS: FaqFrameItem[] = [
  { q: "What file types can I upload?", a: "Images, PDFs, video up to 4K, and any design file. Previews are generated for over 60 formats." },
  { q: "Is my data encrypted?", a: "Everything is encrypted in transit with TLS 1.3 and at rest with AES-256. Keys rotate every 90 days." },
  { q: "Can I invite clients?", a: "Yes. Clients join as guests for free, see only the projects you share, and can leave comments." },
];

const CORNERS = [
  { pos: "top-0 left-0", border: "border-t-2 border-l-2", radius: "borderTopLeftRadius", dx: -1, dy: -1 },
  { pos: "top-0 right-0", border: "border-t-2 border-r-2", radius: "borderTopRightRadius", dx: 1, dy: -1 },
  { pos: "bottom-0 left-0", border: "border-b-2 border-l-2", radius: "borderBottomLeftRadius", dx: -1, dy: 1 },
  { pos: "bottom-0 right-0", border: "border-b-2 border-r-2", radius: "borderBottomRightRadius", dx: 1, dy: 1 },
] as const;

export function FaqFrames({ items = DEFAULT_ITEMS, defaultOpen = 0, bracket = 16, corner = 14, bounce = 45, className }: FaqFramesProps) {
  const base = useId();
  const [open, setOpen] = useState<number | null>(defaultOpen);
  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.38 };
  const gap = 5; // how far the frame sits outside the card

  return (
    <div className={cn("flex w-full max-w-sm flex-col gap-3 p-1.5", className)} onKeyDown={(e) => e.key === "Escape" && setOpen(null)}>
      {items.map((item, i) => {
        const isOpen = open === i;
        const dim = open !== null && !isOpen;
        const headId = `${base}-h${i}`;
        const panelId = `${base}-p${i}`;
        return (
          <motion.div
            key={item.q}
            className="relative"
            initial={false}
            animate={{ scale: dim ? 0.97 : 1, opacity: dim ? 0.6 : 1 }}
            whileHover={dim ? { opacity: 0.9 } : undefined}
            transition={spring}
          >
            <AnimatePresence>
              {isOpen &&
                CORNERS.map((c) => (
                  <motion.span
                    key={c.pos}
                    aria-hidden
                    className={cn("pointer-events-none absolute z-10 border-primary", c.pos, c.border)}
                    style={{ width: bracket, height: bracket, margin: -gap, [c.radius]: corner + gap }}
                    initial={{ x: c.dx * 14, y: c.dy * 14, opacity: 0 }}
                    animate={{ x: 0, y: 0, opacity: 1 }}
                    exit={{ x: c.dx * 8, y: c.dy * 8, opacity: 0, transition: { duration: 0.15 } }}
                    transition={spring}
                  />
                ))}
            </AnimatePresence>
            <div style={{ borderRadius: corner }} className={cn("overflow-hidden border bg-card transition-shadow duration-300", isOpen ? "shadow-raised" : "shadow-card")}>
              <button
                id={headId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
                style={{ borderRadius: corner }}
                className="flex min-h-12 w-full select-none items-center gap-3 px-4 text-start text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
              >
                <span className="flex-1 py-2">{item.q}</span>
                <motion.span initial={false} animate={{ rotate: isOpen ? 45 : 0 }} transition={spring} className={cn("shrink-0", isOpen ? "text-primary" : "text-muted-foreground")}>
                  <Plus className="size-4" />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    key="a"
                    id={panelId}
                    role="region"
                    aria-labelledby={headId}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={spring}
                  >
                    <p className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
