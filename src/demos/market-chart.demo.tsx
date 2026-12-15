import type { BlockMeta } from "@/gallery/types";
import { MarketChart } from "@/blocks/market-chart";

export const meta: BlockMeta = {
  slug: "market-chart",
  title: "Market chart",
  category: "Data & charts",
  interaction: "Hover",
  description: "A stock price chart with range tabs. Scrub across it to read the price and change at any point; the line turns green or red with the move.",
  controls: [
    { name: "strokeWidth", label: "Line width", type: "range", min: 1, max: 4, step: 0.5, default: 2, unit: "px" },
    { name: "showBaseline", label: "Opening line", type: "boolean", default: true },
    { name: "showVolume", label: "Volume", type: "boolean", default: true },
    { name: "dimAhead", label: "Dim ahead", type: "boolean", default: true },
  ],
};

export default function Demo({ strokeWidth, showBaseline, showVolume, dimAhead }: { strokeWidth: number; showBaseline: boolean; showVolume: boolean; dimAhead: boolean }) {
  return <MarketChart symbol="ACME" name="Acme Robotics" strokeWidth={strokeWidth} showBaseline={showBaseline} showVolume={showVolume} dimAhead={dimAhead} height={130} />;
}
