import type { BlockMeta } from "@/gallery/types";
import { ScreenWelcomeTour } from "@/blocks/screen-welcome-tour";

export const meta: BlockMeta = {
  slug: "screen-welcome-tour",
  title: "Welcome tour",
  category: "App screens",
  interaction: "Press",
  layout: "screen",
  description: "A product tour: a spotlight cut-out glides between real elements of a mock app while a tooltip follows, and becomes a sheet on a phone.",
  controls: [
    { name: "padding", label: "Spotlight padding", type: "range", min: 0, max: 20, default: 8, unit: "px" },
    { name: "dim", label: "Dim", type: "range", min: 20, max: 90, default: 62, unit: "%" },
  ],
};

export default function Demo({ padding, dim }: { padding: number; dim: number }) {
  return <ScreenWelcomeTour padding={padding} dim={dim} />;
}
