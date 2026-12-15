// Stories: a row of avatar rings. Hover (or focus) one and it grows in place
// into a small story card that plays: segment bars fill one after another and
// the caption changes with each. Move away and it shrinks back to its ring,
// which turns grey once the story has been watched to the end. On touch, tap a
// ring to open its preview and tap again to close. Each ring is a button with
// aria-expanded; the caption of the playing segment is announced politely.

import { useEffect, useState } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/cn";

export type Story = { id: string; name: string; slides: string[]; tone?: 1 | 2 | 3 | 4 | 5 };

export type StoriesProps = {
  stories?: Story[];
  /** How long each segment plays, in ms. */
  duration?: number;
  /** Avatar diameter in px. */
  size?: number;
  /** Ring thickness in px. */
  ring?: number;
  className?: string;
};

const DEFAULT_STORIES: Story[] = [
  { id: "ava", name: "Ava", slides: ["Sunrise hike ☀️", "Made it to the top", "Worth every step"], tone: 3 },
  { id: "ben", name: "Ben", slides: ["New desk setup", "Cable management, finally"], tone: 1 },
  { id: "cleo", name: "Cleo", slides: ["Studio day", "First glaze firing", "It survived!"], tone: 4 },
  { id: "dev", name: "Dev", slides: ["Shipped v2.0 🚀", "Thanks, team"], tone: 2 },
  { id: "eli", name: "Eli", slides: ["Sourdough attempt #4", "Ear achieved"], tone: 5 },
];

function Bars({ count, current, duration, playing }: { count: number; current: number; duration: number; playing: boolean }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="h-0.5 flex-1 overflow-hidden rounded-full" style={{ background: "color-mix(in oklch, var(--card) 40%, transparent)" }}>
          <motion.span
            key={`${i}-${playing}-${current}`}
            className="block h-full origin-left rounded-full rtl:origin-right"
            style={{ background: "var(--card)" }}
            initial={{ scaleX: i < current ? 1 : 0 }}
            animate={{ scaleX: i < current || (i === current && playing) ? 1 : 0 }}
            transition={i === current ? { duration: duration / 1000, ease: "linear" } : { duration: 0 }}
          />
        </span>
      ))}
    </span>
  );
}

export function Stories({ stories = DEFAULT_STORIES, duration = 2200, size = 38, ring = 2.5, className }: StoriesProps) {
  const [active, setActive] = useState<string | null>(null);
  const [segment, setSegment] = useState(0);
  const [seen, setSeen] = useState<Set<string>>(() => new Set());

  const story = stories.find((s) => s.id === active);
  // Step through the segments while a story is open.
  useEffect(() => {
    if (!story) return;
    const t = window.setTimeout(() => {
      if (segment < story.slides.length - 1) setSegment(segment + 1);
      else setSeen((s) => new Set(s).add(story.id));
    }, duration);
    return () => window.clearTimeout(t);
  }, [story, segment, duration]);

  const openStory = (id: string | null) => {
    if (id === active) return;
    setActive(id);
    setSegment(0);
  };

  return (
    <div
      role="group"
      aria-label="Stories"
      className={cn("flex h-44 items-center gap-1.5", className)}
      onPointerLeave={(e) => e.pointerType === "mouse" && openStory(null)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && openStory(null)}
    >
      {stories.map((s) => {
        const open = s.id === active;
        const tone = `var(--chart-${s.tone ?? 1})`;
        const watched = seen.has(s.id);
        const outer = size + ring * 2 + 4;
        return (
          <motion.button
            key={s.id}
            type="button"
            layout
            aria-expanded={open}
            aria-label={`${s.name}'s story${watched ? ", watched" : ""}`}
            onPointerEnter={(e) => e.pointerType === "mouse" && openStory(s.id)}
            onFocus={(e) => e.currentTarget.matches(":focus-visible") && openStory(s.id)}
            onClick={() => (open ? openStory(null) : openStory(s.id))}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            style={{
              width: open ? 112 : outer,
              height: open ? 168 : outer,
              borderRadius: open ? 18 : outer / 2,
              padding: open ? 0 : ring,
              background: open ? undefined : watched ? "var(--border)" : `conic-gradient(from 210deg, ${tone}, var(--chart-4), var(--chart-3), ${tone})`,
            }}
            className="relative shrink-0 overflow-hidden shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {open ? (
              <motion.span
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: 0.08 }}
                className="absolute inset-0 flex flex-col justify-between p-2 text-start"
                style={{ background: `linear-gradient(170deg, color-mix(in oklch, ${tone} 80%, var(--card)), color-mix(in oklch, ${tone} 70%, var(--foreground)))`, color: "var(--card)" }}
              >
                <span className="flex flex-col gap-1.5">
                  <Bars count={s.slides.length} current={segment} duration={duration} playing={open} />
                  <span className="flex items-center gap-1.5">
                    <span className="flex size-5 items-center justify-center rounded-full text-[9px] font-bold" style={{ background: "var(--card)", color: tone }}>
                      {s.name[0]}
                    </span>
                    <span className="text-[11px] font-semibold">{s.name}</span>
                    <span className="text-[10px] opacity-75">2h</span>
                  </span>
                </span>
                <motion.span key={segment} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="text-xs font-semibold leading-snug" aria-live="polite">
                  {s.slides[segment]}
                </motion.span>
              </motion.span>
            ) : (
              <motion.span
                layout
                className="flex size-full items-center justify-center rounded-full border-2 border-card text-sm font-semibold"
                style={{ background: `color-mix(in oklch, ${tone} 25%, var(--card))`, color: `color-mix(in oklch, ${tone} 70%, var(--foreground))` }}
              >
                {s.name[0]}
              </motion.span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
