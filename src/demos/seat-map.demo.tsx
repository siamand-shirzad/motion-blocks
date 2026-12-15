import type { BlockMeta } from "@/gallery/types";
import { SeatMap } from "@/blocks/seat-map";

export const meta: BlockMeta = {
  slug: "seat-map",
  title: "Seat map",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A small cinema seating chart. Press free seats to pick them; they pop and fill, the total springs, and going over the limit gives a gentle shake.",
  controls: [
    { name: "maxSeats", label: "Seat limit", type: "range", min: 1, max: 8, default: 4 },
    { name: "price", label: "Ticket price", type: "range", min: 5, max: 30, default: 14, unit: "$" },
    { name: "bounce", label: "Pop", type: "range", min: 0, max: 100, default: 40 },
  ],
};

export default function Demo({ maxSeats, price, bounce }: { maxSeats: number; price: number; bounce: number }) {
  return <SeatMap maxSeats={maxSeats} price={price} bounce={bounce} />;
}
