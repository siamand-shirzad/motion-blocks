import type { BlockMeta } from "@/gallery/types";
import { ConnectSources } from "@/blocks/connect-sources";

export const meta: BlockMeta = {
  slug: "connect-sources",
  title: "Connect sources",
  category: "Cards & surfaces",
  interaction: "Press",
  description: "Data sources wired to a workspace hub. Press a source to connect it and a wire draws itself across with data pulsing along it; press again to unplug.",
  controls: [
    { name: "connectTime", label: "Connect time", type: "range", min: 200, max: 3000, step: 100, default: 1000, unit: "ms" },
    { name: "curve", label: "Curve", type: "range", min: 0, max: 100, default: 60 },
    { name: "flow", label: "Data flow", type: "boolean", default: true },
  ],
};

export default function Demo({ connectTime, curve, flow }: { connectTime: number; curve: number; flow: boolean }) {
  return <ConnectSources connectTime={connectTime} curve={curve} flow={flow} hubLabel="Analytics" />;
}
