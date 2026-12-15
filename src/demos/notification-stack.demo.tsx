import type { BlockMeta } from "@/gallery/types";
import { NotificationStack } from "@/blocks/notification-stack";

export const meta: BlockMeta = {
  slug: "notification-stack",
  title: "Notification stack",
  category: "iOS & Liquid Glass",
  interaction: "Swipe",
  description: "Lock-screen notifications in Liquid Glass. Tap the stack to fan it out, swipe a card toward the start to clear it, and the rest reflow on springs.",
  controls: [
    { name: "stiffness", label: "Stiffness", type: "range", min: 200, max: 600, default: 380 },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 120, default: 40, unit: "ms" },
    { name: "peek", label: "Peek", type: "range", min: 4, max: 16, default: 9, unit: "px" },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 16, unit: "px" },
  ],
};

export default function Demo({ stiffness, stagger, peek, refraction }: { stiffness: number; stagger: number; peek: number; refraction: number }) {
  return <NotificationStack stiffness={stiffness} stagger={stagger} peek={peek} refraction={refraction} />;
}
