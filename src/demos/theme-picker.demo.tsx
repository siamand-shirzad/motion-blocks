import type { BlockMeta } from "@/gallery/types";
import { ThemePicker } from "@/blocks/theme-picker";

export const meta: BlockMeta = {
  slug: "theme-picker",
  title: "Theme picker",
  category: "app-components",
  interaction: "Press",
  layout: "wide",
  description: "Six palette cards that re-skin a live mini app by swapping CSS variables on its root only. Includes a light and dark preview.",
  controls: [
    { name: "radius", label: "Corner radius", type: "range", min: 0, max: 18, default: 10, unit: "px" },
    { name: "dark", label: "Dark preview", type: "boolean", default: false },
  ],
};

export default function Demo({ radius, dark }: { radius: number; dark: boolean }) {
  return (
    <div className="w-full max-w-xl">
      <ThemePicker key={String(dark)} dark={dark} radius={radius} />
    </div>
  );
}
