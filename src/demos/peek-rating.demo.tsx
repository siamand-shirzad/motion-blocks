import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { PeekRating } from "@/blocks/peek-rating";

export const meta: BlockMeta = {
  slug: "peek-rating",
  title: "Peek rating",
  category: "Inputs & controls",
  interaction: "Hover",
  description: "A star rating with a little face that peeks over the bar, slides to the star you hover and frowns or grins to match the score.",
  controls: [
    { name: "size", label: "Star size", type: "range", min: 22, max: 44, default: 34, unit: "px" },
    { name: "peek", label: "Peek", type: "range", min: 12, max: 36, default: 26, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
  ],
};

export default function Demo({ size, peek, bounce }: { size: number; peek: number; bounce: number }) {
  const [rating, setRating] = useState(0);
  return (
    <div className="flex flex-col items-center gap-1">
      <p className="text-xs text-muted-foreground">How was your delivery from Oak & Ember?</p>
      <PeekRating value={rating} onChange={setRating} size={size} peek={peek} bounce={bounce} label="Rate your delivery" />
    </div>
  );
}
