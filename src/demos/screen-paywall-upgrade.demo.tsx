import type { BlockMeta } from "@/gallery/types";
import { ScreenPaywallUpgrade } from "@/blocks/screen-paywall-upgrade";

export const meta: BlockMeta = {
  slug: "screen-paywall-upgrade",
  title: "Paywall upgrade",
  category: "App screens",
  interaction: "Press",
  layout: "screen",
  description: "An upgrade dialog over a blurred app: monthly/yearly toggle with rolling prices, plan cards with a gliding highlight, and a fake checkout with a success state.",
  controls: [
    { name: "yearlyDiscount", label: "Yearly discount", type: "range", min: 0, max: 40, step: 5, default: 20, unit: "%" },
    { name: "initialPlan", label: "Selected plan", type: "select", options: ["free", "pro", "team"], default: "pro" },
  ],
};

export default function Demo({ yearlyDiscount, initialPlan }: { yearlyDiscount: number; initialPlan: "free" | "pro" | "team" }) {
  return <ScreenPaywallUpgrade key={initialPlan} yearlyDiscount={yearlyDiscount} initialPlan={initialPlan} />;
}
