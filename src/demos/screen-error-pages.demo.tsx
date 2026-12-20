import type { BlockMeta } from "@/gallery/types";
import { ScreenErrorPages } from "@/blocks/screen-error-pages";

export const meta: BlockMeta = {
  slug: "screen-error-pages",
  title: "Error pages",
  category: "app-screens",
  interaction: "Hover",
  layout: "screen",
  description: "404, 500, offline and no-access pages with characters whose eyes follow the pointer and a parallax scene. Each state has its own working action.",
  controls: [
    { name: "initial", label: "Start on", type: "select", options: ["404", "500", "offline", "access"], default: "404" },
    { name: "follow", label: "Pointer follow", type: "range", min: 0, max: 100, default: 70 },
  ],
};

export default function Demo({ initial, follow }: { initial: "404" | "500" | "offline" | "access"; follow: number }) {
  return <ScreenErrorPages key={initial} initial={initial} follow={follow} />;
}
