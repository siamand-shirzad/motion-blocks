// Avatar group: a tight, overlapping stack of people. Hover (or tab into) the
// stack and it fans out so every face is clear; the avatar under the pointer
// lifts above its neighbours and names itself in a tooltip. The "+N" chip at
// the end lists who else is there. Each avatar is a button labelled with the
// person's name; the overlap uses logical margins, so the stack runs the other
// way in RTL.

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type AvatarPerson = { name: string; role?: string; tone?: string };

export type AvatarGroupProps = {
  people?: AvatarPerson[];
  /** Avatars shown before the "+N" chip. */
  max?: number;
  /** Avatar diameter in px. */
  size?: number;
  /** How much each avatar tucks under the previous one at rest, in px. */
  overlap?: number;
  /** Gap between avatars once the stack fans out, in px. */
  spread?: number;
  onSelect?: (person: AvatarPerson) => void;
  className?: string;
};

const TONES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

const DEFAULT_PEOPLE: AvatarPerson[] = [
  { name: "Maya Chen", role: "Design lead" },
  { name: "Leo Okafor", role: "Engineering" },
  { name: "Priya Shah", role: "Product" },
  { name: "Tom Becker", role: "Marketing" },
  { name: "Ana Souza", role: "Research" },
  { name: "Jonas Berg", role: "Engineering" },
  { name: "Emma Wright", role: "Support" },
  { name: "Kenji Mori", role: "Finance" },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

function Tip({ children }: { children: ReactNode }) {
  return (
    <motion.span
      role="tooltip"
      initial={{ opacity: 0, y: 6, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 4, scale: 0.95 }}
      transition={{ type: "spring", bounce: 0.3, visualDuration: 0.2 }}
      className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border bg-popover px-2.5 py-1.5 text-center text-xs shadow-raised"
    >
      {children}
    </motion.span>
  );
}

export function AvatarGroup({ people = DEFAULT_PEOPLE, max = 5, size = 40, overlap = 12, spread = 4, onSelect, className }: AvatarGroupProps) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const shown = people.slice(0, max);
  const rest = people.slice(max);
  const spring = { type: "spring" as const, bounce: 0.35, visualDuration: 0.35 };
  const avatar = "relative flex shrink-0 select-none items-center justify-center rounded-full font-semibold ring-[2.5px] ring-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60";

  return (
    <div
      role="group"
      aria-label={`${people.length} people`}
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => {
        setOpen(false);
        setHover(null);
      }}
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
          setHover(null);
        }
      }}
      className={cn("flex items-center py-1", className)}
    >
      {shown.map((p, i) => {
        const tone = p.tone ?? TONES[i % TONES.length];
        const lifted = hover === i;
        return (
          <motion.button
            key={p.name}
            type="button"
            aria-label={p.role ? `${p.name}, ${p.role}` : p.name}
            onPointerEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onClick={() => onSelect?.(p)}
            initial={false}
            animate={{ marginInlineStart: i === 0 ? 0 : open ? spread : -overlap, y: lifted ? -6 : 0, scale: lifted ? 1.12 : 1 }}
            transition={spring}
            style={{
              width: size,
              height: size,
              fontSize: size * 0.36,
              zIndex: lifted ? 20 : shown.length - i,
              color: tone,
              background: `color-mix(in oklch, ${tone} 18%, var(--card))`,
            }}
            className={avatar}
          >
            {initials(p.name)}
            <AnimatePresence>
              {lifted && (
                <Tip>
                  <span className="block font-medium text-popover-foreground">{p.name}</span>
                  {p.role && <span className="block text-[11px] text-muted-foreground">{p.role}</span>}
                </Tip>
              )}
            </AnimatePresence>
          </motion.button>
        );
      })}
      {rest.length > 0 && (
        <motion.button
          type="button"
          aria-label={`${rest.length} more: ${rest.map((p) => p.name).join(", ")}`}
          onPointerEnter={() => setHover(shown.length)}
          onFocus={() => setHover(shown.length)}
          initial={false}
          animate={{ marginInlineStart: open ? spread : -overlap, y: hover === shown.length ? -6 : 0 }}
          transition={spring}
          style={{ width: size, height: size, fontSize: size * 0.32, zIndex: hover === shown.length ? 20 : 0 }}
          className={cn(avatar, "bg-muted text-muted-foreground")}
        >
          +{rest.length}
          <AnimatePresence>
            {hover === shown.length && (
              <Tip>
                {rest.map((p) => (
                  <span key={p.name} className="block text-start text-popover-foreground">{p.name}</span>
                ))}
              </Tip>
            )}
          </AnimatePresence>
        </motion.button>
      )}
    </div>
  );
}
