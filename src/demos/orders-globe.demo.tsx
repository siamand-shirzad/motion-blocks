import type { BlockMeta } from "@/gallery/types";
import { OrdersGlobe } from "@/blocks/orders-globe";

export const meta: BlockMeta = {
  slug: "orders-globe",
  title: "Orders globe",
  category: "Data & charts",
  interaction: "Drag",
  description: "A dotted world that turns on its own while live orders arc in from customers' cities to your warehouse. Drag or flick to spin it.",
  controls: [
    { name: "rate", label: "Order rate", type: "range", min: 0, max: 100, default: 55 },
    { name: "arcHeight", label: "Arc height", type: "range", min: 0, max: 100, default: 50 },
    { name: "spin", label: "Idle spin", type: "range", min: 0, max: 100, default: 25 },
  ],
};

export default function Demo({ rate, arcHeight, spin }: { rate: number; arcHeight: number; spin: number }) {
  return <OrdersGlobe rate={rate} arcHeight={arcHeight} spin={spin} size={210} />;
}
