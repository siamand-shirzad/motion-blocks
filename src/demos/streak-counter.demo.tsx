import type { BlockMeta } from "@/gallery/types";
import { StreakCounter } from "@/blocks/streak-counter";

export const meta: BlockMeta = {
  slug: "streak-counter",
  title: "Streak counter",
  category: "Feedback & status",
  interaction: "Press",
  description: "Log today's check-in to roll the streak count upward, light up the final day of the week, and fire a celebratory ring around the flame.",
  controls: [
    { name: "startDays", label: "Start days", type: "range", min: 1, max: 30, default: 6 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
  ],
};

export default function Demo({ startDays, bounce }: { startDays: number; bounce: number }) {
  return <StreakCounter key={startDays} startDays={startDays} bounce={bounce} />;
}
