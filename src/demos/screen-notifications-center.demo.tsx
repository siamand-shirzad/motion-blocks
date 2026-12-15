import type { BlockMeta } from "@/gallery/types";
import { ScreenNotificationsCenter } from "@/blocks/screen-notifications-center";

export const meta: BlockMeta = {
  slug: "screen-notifications-center",
  title: "Notifications centre",
  category: "App screens",
  interaction: "Swipe",
  layout: "screen",
  description: "An inbox with All, Unread and Mentions tabs. Swipe a row to archive or mark read, select several for bulk actions, undo from the toast, and see a calm empty state.",
  controls: [
    { name: "threshold", label: "Swipe distance", type: "range", min: 48, max: 160, step: 4, default: 96, unit: "px" },
    { name: "empty", label: "Start empty", type: "boolean", default: false },
  ],
};

export default function Demo({ threshold, empty }: { threshold: number; empty: boolean }) {
  return <ScreenNotificationsCenter key={String(empty)} threshold={threshold} empty={empty} />;
}
