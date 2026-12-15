import { useState } from "react";
import { MessageSquarePlus } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { SelectionActions } from "@/blocks/selection-actions";

export const meta: BlockMeta = {
  slug: "selection-actions",
  title: "Selection actions",
  category: "Text & effects",
  interaction: "Press",
  description: "Select words and an action bubble springs out of the selection: highlight with a marker sweep, copy, or comment. It follows the selection and folds away when it collapses.",
  controls: [
    { name: "placement", label: "Placement", type: "select", options: ["above", "below"], default: "above" },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 80, default: 30, unit: "ms" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
  ],
};

const passage =
  "Good interfaces explain themselves. Every motion should answer a question the user is already asking: where did that come from, and where did it go?";

export default function Demo({ placement, stagger, bounce }: { placement: string; stagger: number; bounce: number }) {
  const [note, setNote] = useState("Select a few words to see the actions.");
  return (
    <div className="flex w-full max-w-80 flex-col gap-3 pt-12 pb-4">
      <SelectionActions
        text={passage}
        defaultHighlights={[[0, 34]]}
        placement={placement as "above" | "below"}
        stagger={stagger}
        bounce={bounce}
        actions={[{ label: "Comment", icon: MessageSquarePlus, onSelect: (t) => setNote(`Comment on “${t.length > 32 ? `${t.slice(0, 32)}…` : t}”`) }]}
      />
      <p className="px-1 text-xs text-muted-foreground" aria-live="polite">{note}</p>
    </div>
  );
}
