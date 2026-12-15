import type { BlockMeta } from "@/gallery/types";
import { Vpn } from "@/blocks/vpn";

export const meta: BlockMeta = {
  slug: "vpn",
  title: "VPN",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A VPN's one big button: rings ripple out while it connects, then it turns green with a shield and a session clock. Tap the server row to switch location.",
  controls: [
    { name: "connectTime", label: "Handshake", type: "range", min: 0.5, max: 5, step: 0.1, default: 1.8, unit: "s" },
    { name: "rings", label: "Ripples", type: "range", min: 0, max: 4, default: 3 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
  ],
};

export default function Demo({ connectTime, rings, bounce }: { connectTime: number; rings: number; bounce: number }) {
  return <Vpn connectTime={connectTime} rings={rings} bounce={bounce} />;
}
