import type { BlockMeta } from "@/gallery/types";
import { ScreenSignin } from "@/blocks/screen-signin";

export const meta: BlockMeta = {
  slug: "screen-signin",
  title: "Sign in",
  category: "app-screens",
  interaction: "Type",
  layout: "screen",
  description: "Split sign-in screen with email and password, show/hide, inline validation that shakes the card, and a magic-link mode that morphs the form.",
  controls: [
    { name: "showArt", label: "Brand art panel", type: "boolean", default: true },
    { name: "latency", label: "Request time", type: "range", min: 300, max: 3000, step: 100, default: 1400, unit: "ms" },
  ],
};

export default function Demo({ showArt, latency }: { showArt: boolean; latency: number }) {
  return <ScreenSignin showArt={showArt} latency={latency} />;
}
