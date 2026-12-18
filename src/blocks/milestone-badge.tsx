// Milestone badge: an achievement unlock card with a spring-sealed medallion,
// expanding radial spark burst, and tier progress rail.
//
// Press Unlock to burst the crest into place with a ring wave and radial
// sparks, or cycle between milestones to preview different unlock tiers.
// Accessibility: real buttons, live status region announcing the unlocked
// milestone, and reduced-motion swaps the burst for a clean opacity reveal.

import { useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Award, Check, Flame, Rocket, Sparkles, Trophy } from "lucide-react";

import { cn } from "@/lib/cn";

export type Milestone = {
  id: string;
  title: string;
  subtitle: string;
  tier: string;
  progress: number;
  icon: "rocket" | "flame" | "trophy" | "award";
};

export type MilestoneBadgeProps = {
  /** Spring bounciness from 0 (crisp) to 100 (playful). */
  bounce?: number;
  /** Number of radial spark rays on unlock. */
  sparks?: number;
  className?: string;
};

const MILESTONES: Milestone[] = [
  { id: "ship", title: "First release", subtitle: "Shipped v1.0 to production", tier: "Tier 1 · 100 pts", progress: 100, icon: "rocket" },
  { id: "streak", title: "14-day streak", subtitle: "Closed tasks two weeks running", tier: "Tier 2 · 250 pts", progress: 100, icon: "flame" },
  { id: "zero", title: "Zero backlog", subtitle: "Cleared every open ticket", tier: "Tier 3 · 500 pts", progress: 100, icon: "trophy" },
  { id: "mentor", title: "Team reviewer", subtitle: "Reviewed 25 pull requests", tier: "Tier 4 · 800 pts", progress: 100, icon: "award" },
];

const ICONS = { rocket: Rocket, flame: Flame, trophy: Trophy, award: Award };

export function MilestoneBadge({ bounce = 42, sparks = 10, className }: MilestoneBadgeProps) {
  const reduced = useReducedMotion();
  const statusId = useId();
  const [index, setIndex] = useState(0);
  const [unlocked, setUnlocked] = useState<Record<string, number>>({ ship: 1 });

  const item = MILESTONES[index]!;
  const Icon = ICONS[item.icon];
  const burstKey = unlocked[item.id] ?? 0;
  const isUnlocked = burstKey > 0;

  const damping = Math.round(28 - bounce * 0.16);
  const stiffness = Math.round(340 + bounce * 2);
  const spring = reduced ? { duration: 0.15 } : { type: "spring" as const, stiffness, damping };

  const trigger = () => {
    setUnlocked((prev) => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }));
  };

  const cycle = (dir: -1 | 1) => {
    setIndex((i) => (i + dir + MILESTONES.length) % MILESTONES.length);
  };

  return (
    <div className={cn("w-full max-w-xs rounded-2xl border bg-card p-5 shadow-card", className)}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
          <Sparkles className="size-3 text-primary" />
          {item.tier}
        </span>
        <div className="flex items-center gap-1">
          {MILESTONES.map((m, i) => (
            <button
              key={m.id}
              type="button"
              aria-label={`Preview ${m.title}`}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={cn(
                "h-1.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                i === index ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60",
              )}
            />
          ))}
        </div>
      </div>

      <div className="relative mx-auto my-3 flex size-24 items-center justify-center">
        {!reduced && burstKey > 0 && (
          <div key={`${item.id}-${burstKey}`} aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <motion.span
              initial={{ scale: 0.5, opacity: 0.7 }}
              animate={{ scale: 1.75, opacity: 0 }}
              transition={{ duration: 0.65, ease: "easeOut" }}
              className="absolute size-16 rounded-full border-2 border-primary/50"
            />
            {Array.from({ length: sparks }).map((_, i) => {
              const angle = (i / sparks) * Math.PI * 2;
              const dist = 42 + (i % 2) * 10;
              return (
                <motion.span
                  key={i}
                  initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
                  animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, scale: 0, opacity: 0 }}
                  transition={{ duration: 0.55 + (i % 3) * 0.06, ease: "easeOut" }}
                  className={cn("absolute size-1.5 rounded-full", i % 2 === 0 ? "bg-primary" : "bg-warning")}
                />
              );
            })}
          </div>
        )}

        <motion.div
          key={`${item.id}-crest-${burstKey}`}
          initial={reduced ? { opacity: 0.6 } : { scale: 0.68, rotate: -14 }}
          animate={reduced ? { opacity: 1 } : { scale: 1, rotate: 0 }}
          transition={spring}
          className={cn(
            "relative flex size-16 items-center justify-center rounded-2xl border shadow-card transition-colors",
            isUnlocked ? "border-primary/30 bg-primary text-primary-foreground" : "border-border bg-muted text-muted-foreground",
          )}
        >
          <Icon className="size-7" />
          <AnimatePresence>
            {isUnlocked && (
              <motion.span
                initial={reduced ? { opacity: 0 } : { scale: 0, opacity: 0 }}
                animate={reduced ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={spring}
                className="absolute -end-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full border-2 border-card bg-success text-primary-foreground"
              >
                <Check className="size-3.5 stroke-[3]" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      <div className="text-center">
        <p className="text-base font-semibold tracking-tight">{item.title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{item.subtitle}</p>
      </div>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full origin-left rounded-full bg-primary rtl:origin-right"
          initial={false}
          animate={{ scaleX: isUnlocked ? 1 : 0.35 }}
          transition={spring}
        />
      </div>

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={trigger}
          className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Sparkles className="size-3.5" />
          {isUnlocked ? "Celebrate again" : "Unlock milestone"}
        </button>
        <button
          type="button"
          onClick={() => cycle(1)}
          className="flex h-9 items-center justify-center rounded-xl border bg-background px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Next
        </button>
      </div>

      <p id={statusId} role="status" aria-live="polite" className="sr-only">
        {isUnlocked ? `${item.title} unlocked` : `${item.title} locked`}
      </p>
    </div>
  );
}
