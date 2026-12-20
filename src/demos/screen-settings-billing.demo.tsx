import type { BlockMeta } from "@/gallery/types";
import { ScreenSettingsBilling } from "@/blocks/screen-settings-billing";

export const meta: BlockMeta = {
  slug: "screen-settings-billing",
  title: "Billing settings",
  category: "app-screens",
  interaction: "Press",
  layout: "screen",
  description: "Plan cards with a monthly/yearly toggle that rolls the prices, usage meters, a card with an update dialog and an invoice history with download states.",
  controls: [
    { name: "yearly", label: "Yearly billing", type: "boolean", default: false },
    { name: "discount", label: "Yearly discount", type: "range", min: 0, max: 40, step: 5, default: 20, unit: "%" },
  ],
};

export default function Demo({ yearly, discount }: { yearly: boolean; discount: number }) {
  return <ScreenSettingsBilling key={String(yearly)} yearly={yearly} discount={discount} />;
}
