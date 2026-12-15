// Skeleton morph: placeholders that turn into the real content in place.
// Each grey shape reshapes into the size of what it was standing in for (a
// line into a name, a circle into an avatar) while the content blurs into
// focus, one piece after another. `SkeletonMorph` wraps any piece; the card
// below shows a profile built from it. The card sets aria-busy while loading
// and the placeholders are hidden from screen readers. Pieces are laid out
// with logical properties, so the card mirrors in RTL.

import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type SkeletonMorphProps = {
  loaded: boolean;
  /** Placeholder size; numbers are px. Match `height` to the content's line box so only the width morphs. */
  width?: number | string;
  height?: number | string;
  /** Height of the visible grey bar inside that box (defaults to the full height). */
  bar?: number | string;
  /** Corner radius of the placeholder and the content box. */
  radius?: number | string;
  /** Position in the reveal order. */
  index?: number;
  /** Delay between pieces, in ms. */
  stagger?: number;
  /** A soft sweep of light across the placeholder. */
  shimmer?: boolean;
  children: ReactNode;
  className?: string;
};

export function SkeletonMorph({ loaded, width = 120, height = 12, bar, radius = 6, index = 0, stagger = 70, shimmer = true, children, className }: SkeletonMorphProps) {
  const reduce = useReducedMotion();
  const delay = loaded ? (index * stagger) / 1000 : 0;
  const spring = { type: "spring" as const, stiffness: 380, damping: 32, delay };
  return (
    <motion.span layout transition={{ layout: spring }} style={{ borderRadius: radius }} className={cn("relative inline-flex max-w-full overflow-hidden align-middle", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        {loaded ? (
          <motion.span
            key="content"
            layout="position"
            className="flex w-full"
            initial={{ opacity: 0, filter: "blur(6px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, delay }}
          >
            {children}
          </motion.span>
        ) : (
          <motion.span
            key="skeleton"
            aria-hidden
            className="flex max-w-full items-center"
            style={{ width, height }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2, delay } }}
          >
            <span className="relative block w-full overflow-hidden bg-muted" style={{ height: bar ?? height, borderRadius: radius }}>
            {shimmer && !reduce && (
              <motion.span
                className="absolute inset-y-0 w-2/3 bg-gradient-to-r from-transparent via-foreground/[0.07] to-transparent"
                initial={{ left: "-70%" }}
                animate={{ left: "110%" }}
                transition={{ duration: 1.4, ease: "easeInOut", repeat: Infinity, delay: index * 0.05 }}
              />
            )}
            </span>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.span>
  );
}

export type SkeletonMorphCardProps = {
  loaded?: boolean;
  stagger?: number;
  shimmer?: boolean;
  /** Card corner radius in px. */
  corner?: number;
  className?: string;
};

/** A profile card built from SkeletonMorph pieces. */
export function SkeletonMorphCard({ loaded = false, stagger = 70, shimmer = true, corner = 16, className }: SkeletonMorphCardProps) {
  const piece = { loaded, stagger, shimmer };
  return (
    <div aria-busy={!loaded} style={{ borderRadius: corner }} className={cn("w-72 overflow-hidden border bg-card p-3 shadow-card", className)}>
      {!loaded && <span className="sr-only">Loading profile</span>}
      <SkeletonMorph {...piece} index={0} width="100%" height={44} radius={Math.max(4, corner - 6)} className="flex w-full">
        <span className="block h-11 w-full bg-gradient-to-br from-chart-1 via-chart-4 to-chart-3" />
      </SkeletonMorph>
      <div className="-mt-5 flex items-end gap-3 ps-3">
        <SkeletonMorph {...piece} index={1} width={48} height={48} radius={999} className="ring-4 ring-card">
          <span className="flex size-12 items-center justify-center bg-primary text-sm font-semibold text-primary-foreground">PR</span>
        </SkeletonMorph>
      </div>
      <div className="mt-2.5 flex flex-col items-start gap-1.5 px-1">
        <SkeletonMorph {...piece} index={2} width={112} height={20} bar={13}>
          <span className="text-sm font-semibold leading-5">Priya Raman</span>
        </SkeletonMorph>
        <SkeletonMorph {...piece} index={3} width={168} height={16} bar={10}>
          <span className="text-xs text-muted-foreground">Product designer · Northwind</span>
        </SkeletonMorph>
        <SkeletonMorph {...piece} index={4} width="100%" height={39} bar={32} className="mt-1 w-full">
          <span className="text-start text-xs leading-relaxed text-muted-foreground">Designing calm tools for busy teams. Currently obsessed with motion and type.</span>
        </SkeletonMorph>
        <div className="mt-1 flex gap-3">
          <SkeletonMorph {...piece} index={5} width={64} height={16} bar={10}>
            <span dir="ltr" className="text-xs"><b className="font-semibold">1,284</b> <span className="text-muted-foreground">followers</span></span>
          </SkeletonMorph>
          <SkeletonMorph {...piece} index={6} width={52} height={16} bar={10}>
            <span dir="ltr" className="text-xs"><b className="font-semibold">312</b> <span className="text-muted-foreground">posts</span></span>
          </SkeletonMorph>
        </div>
      </div>
    </div>
  );
}
