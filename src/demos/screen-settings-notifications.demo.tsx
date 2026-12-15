import type { BlockMeta } from "@/gallery/types";
import { ScreenSettingsNotifications, type Frequency } from "@/blocks/screen-settings-notifications";

export const meta: BlockMeta = {
  slug: "screen-settings-notifications",
  title: "Notification settings",
  category: "App screens",
  interaction: "Press",
  layout: "screen",
  description: "A channels by events switch matrix with column toggles, a digest schedule picker that explains itself, quiet hours and autosave status.",
  controls: [
    { name: "frequency", label: "Digest", type: "select", options: ["Instant", "Hourly", "Daily", "Weekly"], default: "Daily" },
    { name: "paused", label: "Do not disturb", type: "boolean", default: false },
  ],
};

export default function Demo({ frequency, paused }: { frequency: Frequency; paused: boolean }) {
  return <ScreenSettingsNotifications key={`${frequency}${paused}`} frequency={frequency} paused={paused} />;
}
