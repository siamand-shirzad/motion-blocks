// Morph avatar stack: a compact row of overlapping faces that expands into a
// full participant card on one shared surface. Removing someone collapses the
// row back into the remaining faces, and inviting adds a new person.
// Accessibility: the stack is a real button with aria-expanded; Escape closes
// and returns focus, and every roster row has a labelled remove button.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";
import { Check, UserMinus, UserPlus, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type Participant = {
  id: string;
  name: string;
  role: string;
  initials: string;
};

export type MorphAvatarStackProps = {
  people?: Participant[];
  /** Faces visible before the +N counter in the collapsed state. */
  max?: number;
  onInvite?: (person: Participant) => void;
  onRemove?: (person: Participant) => void;
  bounce?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

const SEED: Participant[] = [
  { id: "p1", name: "Maya Lin", role: "Design lead", initials: "ML" },
  { id: "p2", name: "Omar Farah", role: "iOS engineer", initials: "OF" },
  { id: "p3", name: "Lena Meyer", role: "Motion", initials: "LM" },
  { id: "p4", name: "Jonas Berg", role: "QA", initials: "JB" },
];

const CANDIDATES: Participant[] = [
  { id: "p5", name: "Priya Nair", role: "Product", initials: "PN" },
  { id: "p6", name: "Theo Rossi", role: "Frontend", initials: "TR" },
  { id: "p7", name: "Ava Chen", role: "Research", initials: "AC" },
];

export function MorphAvatarStack({
  people = SEED,
  max = 4,
  onInvite,
  onRemove,
  bounce = 26,
  corner = 18,
  sound = true,
  className,
}: MorphAvatarStackProps) {
  const reduced = useReducedMotion();
  const groupId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [roster, setRoster] = useState(people);
  const [note, setNote] = useState("");

  const spring: Transition = reduced
    ? { duration: 0.08 }
    : { type: "spring", stiffness: 420 + bounce * 1.4, damping: Math.max(18, 34 - bounce * 0.16) };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        if (sound) playSound("close");
        window.setTimeout(() => triggerRef.current?.focus(), 0);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, sound]);

  const visible = roster.slice(0, max);
  const extra = Math.max(0, roster.length - visible.length);
  const available = CANDIDATES.filter((person) => !roster.some((member) => member.id === person.id));

  const toggle = () => {
    if (open) {
      setOpen(false);
      if (sound) playSound("close");
    } else {
      setOpen(true);
      if (sound) playSound("open");
    }
  };

  const remove = (person: Participant) => {
    setRoster((current) => current.filter((member) => member.id !== person.id));
    setNote(`${person.name} removed`);
    onRemove?.(person);
    if (sound) playSound("delete");
  };

  const invite = () => {
    const person = available[0];
    if (!person) return;
    setRoster((current) => [...current, person]);
    setNote(`${person.name} invited`);
    onInvite?.(person);
    if (sound) playSound("success");
  };

  return (
    <div className={cn("flex min-h-[14rem] w-full max-w-sm flex-col items-center justify-center gap-3", className)}>
      <LayoutGroup id={groupId}>
        <motion.div
          layout
          transition={spring}
          style={{ borderRadius: open ? corner : 9999 }}
          className={cn("overflow-hidden border bg-card text-card-foreground", open ? "w-full shadow-raised" : "shadow-card")}
        >
          {!open ? (
            <button
              ref={triggerRef}
              type="button"
              onClick={toggle}
              aria-expanded={false}
              aria-label={`Show ${roster.length} participants`}
              className="flex h-12 items-center gap-2 rounded-full ps-2 pe-3.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="flex -space-x-2 rtl:space-x-reverse">
                {visible.map((person, index) => (
                  <motion.span
                    key={person.id}
                    layoutId={`${groupId}-${person.id}`}
                    transition={spring}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-full border-2 border-card text-[10px] font-semibold text-primary-foreground",
                      ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"][index % 5],
                    )}
                  >
                    {person.initials}
                  </motion.span>
                ))}
                {extra ? (
                  <span className="flex size-8 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-semibold text-muted-foreground">
                    +{extra}
                  </span>
                ) : null}
              </span>
              <span className="text-sm font-medium">{roster.length} in this room</span>
            </button>
          ) : (
            <div className="flex flex-col">
              <div className="flex items-center justify-between gap-2 border-b p-3">
                <div>
                  <p className="text-sm font-semibold">Participants</p>
                  <p className="text-xs text-muted-foreground">{roster.length} people in this room</p>
                </div>
                <button
                  type="button"
                  onClick={toggle}
                  aria-label="Close participants"
                  className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <X className="size-4" />
                </button>
              </div>

              <ul className="flex max-h-56 flex-col overflow-y-auto p-1.5">
                <AnimatePresence initial={false}>
                  {roster.map((person, index) => (
                    <motion.li
                      key={person.id}
                      layout
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -8 }}
                      transition={spring}
                      className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-muted/60"
                    >
                      <motion.span
                        layoutId={`${groupId}-${person.id}`}
                        transition={spring}
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-primary-foreground",
                          ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"][index % 5],
                        )}
                      >
                        {person.initials}
                      </motion.span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{person.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{person.role}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => remove(person)}
                        aria-label={`Remove ${person.name}`}
                        className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      >
                        <UserMinus className="size-3.5" />
                      </button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>

              <div className="border-t p-1.5">
                <button
                  type="button"
                  onClick={invite}
                  disabled={!available.length}
                  className="flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-start text-sm font-medium text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {available.length ? <UserPlus className="size-4" /> : <Check className="size-4" />}
                  {available.length ? `Invite ${available[0].name}` : "Everyone is here"}
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </LayoutGroup>

      <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
        {note || (open ? "Remove or invite people" : "Tap to see everyone")}
      </p>
    </div>
  );
}
