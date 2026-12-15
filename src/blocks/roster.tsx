// Roster: pick people for a task or a meeting. Each row toggles a person; as
// you pick them, their avatar pops into the stack at the top, which slides over
// to make room (layout animation), and folds into a "+N" chip past a limit.
// Unpicking sinks the avatar back out. The count rolls as it changes.
// Avatars are initials on theme chart colours, so nothing is loaded.
// Accessibility: each row is a role="checkbox" button with aria-checked;
// ↑ ↓ Home End move between rows (roving tabindex), Space or Enter toggles.
// The stack is a live summary for screen readers ("3 people selected").

import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

export type RosterPerson = { id: string; name: string; role?: string };

export type RosterProps = {
  people?: RosterPerson[];
  value?: string[];
  defaultValue?: string[];
  onChange?: (ids: string[]) => void;
  label?: string;
  /** Avatars shown in the stack before a "+N" chip. */
  maxStack?: number;
  /** How much stacked avatars overlap, in px. */
  overlap?: number;
  /** How lively avatars pop in, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const TONES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const toneFor = (id: string) => TONES[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

function Avatar({ person, size, ring }: { person: RosterPerson; size: number; ring?: boolean }) {
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center rounded-full font-semibold text-background", ring && "ring-2 ring-card")}
      style={{ width: size, height: size, fontSize: size * 0.36, background: toneFor(person.id) }}
      aria-hidden
    >
      {initials(person.name)}
    </span>
  );
}

const DEFAULT_PEOPLE: RosterPerson[] = [
  { id: "ava", name: "Ava Thompson", role: "Design lead" },
  { id: "leo", name: "Leo Martins", role: "Frontend" },
  { id: "mia", name: "Mia Chen", role: "Product" },
];

export function Roster({
  people = DEFAULT_PEOPLE,
  value: controlled,
  defaultValue = [],
  onChange,
  label = "Assignees",
  maxStack = 4,
  overlap = 10,
  bounce = 45,
  className,
}: RosterProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [focus, setFocus] = useState(0);
  const rows = useRef<(HTMLButtonElement | null)[]>([]);

  const toggle = (id: string) => {
    const next = value.includes(id) ? value.filter((v) => v !== id) : [...value, id];
    setInner(next);
    onChange?.(next);
  };

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const last = people.length - 1;
    let n = -1;
    if (e.key === "ArrowDown") n = Math.min(last, focus + 1);
    else if (e.key === "ArrowUp") n = Math.max(0, focus - 1);
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = last;
    if (n < 0) return;
    e.preventDefault();
    setFocus(n);
    rows.current[n]?.focus();
  };

  const picked = value.map((id) => people.find((p) => p.id === id)).filter((p): p is RosterPerson => !!p);
  const shown = picked.slice(0, maxStack);
  const extra = picked.length - shown.length;
  const pop = { type: "spring", stiffness: 560, damping: 30 - bounce * 0.18 } as const;

  return (
    <div className={cn("flex w-72 max-w-full flex-col overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      <div className="flex h-14 items-center gap-3 border-b px-3.5">
        <div className="flex h-8 min-w-8 items-center" aria-hidden>
          <AnimatePresence initial={false} mode="popLayout">
            {shown.length === 0 && (
              <motion.span key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="size-8 rounded-full border-2 border-dashed" />
            )}
            {shown.map((p, i) => (
              <motion.span
                key={p.id}
                layout
                initial={{ scale: 0, opacity: 0, y: 8 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0, opacity: 0, y: 8, transition: { duration: 0.16 } }}
                transition={pop}
                style={{ marginInlineStart: i === 0 ? 0 : -overlap, zIndex: shown.length - i }}
                className="relative"
              >
                <Avatar person={p} size={32} ring />
              </motion.span>
            ))}
            {extra > 0 && (
              <motion.span
                key="extra"
                layout
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={pop}
                style={{ marginInlineStart: -overlap }}
                className="relative flex size-8 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground ring-2 ring-card"
              >
                +{extra}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <motion.div layout className="flex min-w-0 flex-col leading-tight" aria-live="polite">
          <span className="text-sm font-medium">{label}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {picked.length === 0 ? "Nobody yet" : `${picked.length} ${picked.length === 1 ? "person" : "people"} selected`}
          </span>
        </motion.div>
      </div>
      <div role="group" aria-label={label} onKeyDown={onKey} className="flex max-h-48 flex-col overflow-y-auto p-1.5">
        {people.map((p, i) => {
          const on = value.includes(p.id);
          return (
            <button
              key={p.id}
              ref={(el) => {
                rows.current[i] = el;
              }}
              type="button"
              role="checkbox"
              aria-checked={on}
              tabIndex={i === focus ? 0 : -1}
              onFocus={() => setFocus(i)}
              onClick={() => toggle(p.id)}
              className={cn(
                "group flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-start transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50",
                on ? "bg-accent/60" : "hover:bg-muted",
              )}
            >
              <motion.span animate={{ scale: on ? 0.9 : 1 }} transition={pop}>
                <Avatar person={p} size={30} />
              </motion.span>
              <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <span className="truncate text-sm font-medium">{p.name}</span>
                {p.role && <span className="truncate text-xs text-muted-foreground">{p.role}</span>}
              </span>
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card group-hover:border-muted-foreground/50",
                )}
              >
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={pop}>
                      <Check className="size-3" strokeWidth={3} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
