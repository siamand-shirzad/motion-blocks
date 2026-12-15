// Morph card modal: a grid of cards where pressing one grows it into a modal
// that fills the block, carrying its artwork and title with it (shared
// layout), while the body text fades up underneath. Closing shrinks it back
// into its exact slot in the grid. The modal lives inside the block, so the
// block can sit anywhere on a page.
// The open card is a role="dialog" with aria-modal, focus moves to its close
// button, Tab stays inside, Escape or the backdrop closes it, and focus goes
// back to the card that opened it. Grid order follows reading direction.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";
import { Clock, MapPin, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type MorphCard = { id: string; title: string; subtitle: string; body: string; meta: string; hue: [string, string] };

export type MorphCardModalProps = {
  cards?: MorphCard[];
  /** How lively the card grows, 0 (none) to 100. */
  bounce?: number;
  /** Corner radius in px for cards and the modal. */
  corner?: number;
  /** Blur what sits behind the open modal. */
  blur?: boolean;
  actionLabel?: string;
  className?: string;
};

const DEFAULT_CARDS: MorphCard[] = [
  { id: "kyoto", title: "Kyoto", subtitle: "Temples & maples", meta: "5 days", hue: ["var(--chart-5)", "var(--chart-3)"], body: "Walk the Philosopher's Path at dawn, then lose the afternoon in Nishiki Market. Best from late October." },
  { id: "lisbon", title: "Lisbon", subtitle: "Tiles & tramlines", meta: "4 days", hue: ["var(--chart-3)", "var(--chart-2)"], body: "Ride tram 28 up to Graça, watch sunset from a miradouro, and eat pastéis de nata warm from the oven." },
  { id: "reykjavik", title: "Reykjavík", subtitle: "Lagoons & light", meta: "6 days", hue: ["var(--chart-2)", "var(--chart-1)"], body: "Base yourself in the old harbour, drive the Golden Circle, and chase the northern lights after 10 pm." },
  { id: "oaxaca", title: "Oaxaca", subtitle: "Markets & mezcal", meta: "5 days", hue: ["var(--chart-4)", "var(--chart-5)"], body: "Seven moles in seven days, weaving villages in the valley, and rooftop mezcal as the city glows." },
];

/** Artwork drawn with SVG: layered hills under a sun, tinted from the card's hues. */
function Art({ hue, big }: { hue: [string, string]; big?: boolean }) {
  return (
    <svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice" className="size-full" aria-hidden>
      <rect width="200" height="100" fill={hue[0]} />
      <circle cx="150" cy={big ? 34 : 38} r="16" fill="var(--card)" opacity="0.55" />
      <path d="M0 70 Q40 40 80 62 T160 52 T200 60 V100 H0 Z" fill={hue[1]} opacity="0.85" />
      <path d="M0 84 Q50 62 100 80 T200 76 V100 H0 Z" fill="var(--foreground)" opacity="0.18" />
    </svg>
  );
}

export function MorphCardModal({ cards = DEFAULT_CARDS, bounce = 20, corner = 18, blur = true, actionLabel = "Plan this trip", className }: MorphCardModalProps) {
  const [open, setOpen] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const group = useId();
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastOpened = useRef<string | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 330, damping: 32 - bounce * 0.18 };
  const card = cards.find((c) => c.id === open);

  useEffect(() => {
    if (open) closeBtn.current?.focus();
    else if (lastOpened.current) {
      triggers.current[lastOpened.current]?.focus();
      lastOpened.current = null;
    }
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      setOpen(null);
      return;
    }
    if (e.key !== "Tab" || !dialog.current) return;
    const items = Array.from(dialog.current.querySelectorAll<HTMLElement>("button, [href], input, [tabindex]:not([tabindex='-1'])"));
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <LayoutGroup id={group}>
      <div className={cn("relative w-full max-w-sm", className)}>
        <ul className="grid grid-cols-2 gap-3" aria-hidden={open ? true : undefined} inert={open ? true : undefined}>
          {cards.map((c) => (
            <li key={c.id} className="h-32">
              {open === c.id ? (
                <div className="size-full" />
              ) : (
                <motion.button
                  layoutId={`card-${c.id}`}
                  ref={(el) => {
                    triggers.current[c.id] = el;
                  }}
                  type="button"
                  onClick={() => {
                    lastOpened.current = c.id;
                    setOpen(c.id);
                  }}
                  transition={spring}
                  style={{ borderRadius: corner }}
                  className="flex size-full flex-col overflow-hidden border bg-card text-start shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  whileHover={reduced ? undefined : { y: -2 }}
                  whileTap={reduced ? undefined : { scale: 0.98 }}
                >
                  <motion.div layoutId={`art-${c.id}`} transition={spring} className="h-16 w-full shrink-0 overflow-hidden">
                    <Art hue={c.hue} />
                  </motion.div>
                  <span className="flex flex-col px-3 py-2">
                    <motion.span layoutId={`title-${c.id}`} layout="position" transition={spring} className="text-sm font-semibold">
                      {c.title}
                    </motion.span>
                    <motion.span layoutId={`sub-${c.id}`} layout="position" transition={spring} className="truncate text-xs text-muted-foreground">
                      {c.subtitle}
                    </motion.span>
                  </span>
                </motion.button>
              )}
            </li>
          ))}
        </ul>

        <AnimatePresence>
          {card && (
            <motion.div
              key="backdrop"
              className={cn("absolute -inset-2 z-10 bg-background/50", blur && "backdrop-blur-[3px]")}
              style={{ borderRadius: corner + 6 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.2 }}
              onClick={() => setOpen(null)}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {card && (
            <motion.div
              key={card.id}
              ref={dialog}
              layoutId={`card-${card.id}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${group}-title`}
              onKeyDown={onKeyDown}
              transition={spring}
              style={{ borderRadius: corner }}
              className="absolute inset-0 z-20 flex flex-col overflow-hidden border bg-card shadow-raised"
            >
              <motion.div layoutId={`art-${card.id}`} transition={spring} className="relative h-24 w-full shrink-0 overflow-hidden">
                <Art hue={card.hue} big />
              </motion.div>
              <button
                ref={closeBtn}
                type="button"
                onClick={() => setOpen(null)}
                aria-label="Close"
                className="absolute end-2 top-2 flex size-10 items-center justify-center rounded-full bg-card/70 text-foreground backdrop-blur-sm hover:bg-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <X className="size-4" />
              </button>
              <div className="flex min-h-0 flex-1 flex-col px-4 pt-3 pb-3">
                <motion.h3 id={`${group}-title`} layoutId={`title-${card.id}`} layout="position" transition={spring} className="text-base font-semibold">
                  {card.title}
                </motion.h3>
                <motion.p layoutId={`sub-${card.id}`} layout="position" transition={spring} className="text-xs text-muted-foreground">
                  {card.subtitle}
                </motion.p>
                <motion.div
                  className="mt-2 flex min-h-0 flex-1 flex-col"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: reduced ? 0 : 0.12, duration: 0.25 } }}
                  exit={{ opacity: 0, transition: { duration: 0.08 } }}
                >
                  <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">{card.body}</p>
                  <div className="mt-auto flex items-center gap-3 pt-2">
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3.5" aria-hidden />
                      {card.meta}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="size-3.5" aria-hidden />
                      Guide
                    </span>
                    <button
                      type="button"
                      className="ms-auto h-10 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground shadow-card active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {actionLabel}
                    </button>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
