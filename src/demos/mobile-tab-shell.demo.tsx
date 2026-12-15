import type { BlockMeta } from "@/gallery/types";
import { MobileTabShell } from "@/blocks/mobile-tab-shell";

export const meta: BlockMeta = {
  slug: "mobile-tab-shell",
  title: "Mobile tab shell",
  category: "App components",
  interaction: "Press",
  layout: "wide",
  description: "A phone app shell with a bottom tab bar: sliding pill, badge, a raised centre action that opens a sheet, directional page transitions and per-tab scroll memory.",
  controls: [
    { name: "frame", label: "Device frame", type: "boolean", default: true },
    { name: "height", label: "Height", type: "range", min: 420, max: 640, step: 10, default: 540, unit: "px" },
  ],
};

export default function Demo({ frame, height }: { frame: boolean; height: number }) {
  return <MobileTabShell frame={frame} height={height} width={290} />;
}
