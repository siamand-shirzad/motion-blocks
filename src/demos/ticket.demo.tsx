import type { BlockMeta } from "@/gallery/types";
import { Ticket } from "@/blocks/ticket";

export const meta: BlockMeta = {
  slug: "ticket",
  title: "Ticket",
  category: "Cards & surfaces",
  interaction: "Drag",
  description: "An event ticket whose perforated stub you pull to tear off and check in. Short pulls spring back; a full pull rips the stub away and stamps the ticket.",
  controls: [
    { name: "tearDistance", label: "Tear distance", type: "range", min: 30, max: 140, default: 70, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 28, default: 16, unit: "px" },
  ],
};

export default function Demo({ tearDistance, bounce, corner }: { tearDistance: number; bounce: number; corner: number }) {
  return <Ticket tearDistance={tearDistance} bounce={bounce} corner={corner} />;
}
