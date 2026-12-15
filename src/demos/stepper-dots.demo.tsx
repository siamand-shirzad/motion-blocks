import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import type { BlockMeta } from "@/gallery/types";
import { StepperDots } from "@/blocks/stepper-dots";

export const meta: BlockMeta = {
  slug: "stepper-dots",
  title: "Stepper dots",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "Pagination dots where the active pill stretches like liquid on its way to the next page. Tap a dot, use the arrow keys, or let it autoplay.",
  controls: [
    { name: "stretch", label: "Stretch", type: "range", min: 0, max: 100, default: 55 },
    { name: "pillWidth", label: "Pill width", type: "range", min: 12, max: 48, default: 28, unit: "px" },
    { name: "dotSize", label: "Dot size", type: "range", min: 6, max: 14, default: 8, unit: "px" },
    { name: "autoplay", label: "Autoplay", type: "range", min: 0, max: 6, step: 0.5, default: 0, unit: "s" },
  ],
};

const SLIDES = [
  { title: "Plan the week", body: "Drag tasks onto the days that suit you." },
  { title: "Share a board", body: "Invite your team with a single link." },
  { title: "Track focus time", body: "See where the hours actually went." },
  { title: "Ship on Friday", body: "Release notes write themselves." },
  { title: "Rest on Sunday", body: "Notifications pause until Monday." },
];

export default function Demo({ stretch, pillWidth, dotSize, autoplay }: { stretch: number; pillWidth: number; dotSize: number; autoplay: number }) {
  const [page, setPage] = useState(0);
  return (
    <div className="flex w-64 flex-col items-center gap-4 text-center">
      <div className="relative h-14 w-full overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={page}
            className="absolute inset-0"
            initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
            transition={{ duration: 0.25 }}
          >
            <p className="text-sm font-semibold">{SLIDES[page].title}</p>
            <p className="mt-1 text-xs text-muted-foreground">{SLIDES[page].body}</p>
          </motion.div>
        </AnimatePresence>
      </div>
      <StepperDots count={SLIDES.length} active={page} onChange={setPage} stretch={stretch} pillWidth={pillWidth} dotSize={dotSize} autoplay={autoplay} label="Feature tour" />
    </div>
  );
}
