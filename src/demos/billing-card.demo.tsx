import type { BlockMeta } from "@/gallery/types";
import { BillingCard } from "@/blocks/billing-card";

export const meta: BlockMeta = {
  slug: "billing-card",
  title: "Billing card",
  category: "Cards & surfaces",
  interaction: "Press",
  description: "The payment card on file. Press it to flip it over in 3D to the security code and billing address; a Freeze switch frosts it over.",
  controls: [
    { name: "axis", label: "Flip axis", type: "select", options: ["y", "x"], default: "y" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "sheen", label: "Hover sheen", type: "boolean", default: true },
  ],
};

export default function Demo({ axis, bounce, sheen }: { axis: "y" | "x"; bounce: number; sheen: boolean }) {
  return <BillingCard axis={axis} bounce={bounce} sheen={sheen} />;
}
