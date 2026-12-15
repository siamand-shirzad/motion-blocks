import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { ToastStack, type StackItem } from "@/blocks/toast-stack";

export const meta: BlockMeta = {
  slug: "toast-stack",
  title: "Toast stack",
  category: "Feedback & status",
  interaction: "Hover",
  description: "Notifications folded into a deck with the newest in front. Hover or tab in and the cards spring apart into a list you can read and dismiss.",
  controls: [
    { name: "gap", label: "Gap", type: "range", min: 0, max: 24, default: 10, unit: "px" },
    { name: "peek", label: "Peek", type: "range", min: 4, max: 24, default: 12, unit: "px" },
    { name: "shrink", label: "Shrink", type: "range", min: 0, max: 0.15, step: 0.01, default: 0.06 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

const START: StackItem[] = [
  { id: "a", title: "Deploy succeeded", body: "web-app · production is live", time: "now" },
  { id: "b", title: "Maya mentioned you", body: "“Can you check the onboarding copy?”", time: "2m" },
  { id: "c", title: "Invoice paid", body: "Northwind paid $2,400.00", time: "14m" },
];

const MORE: Omit<StackItem, "id">[] = [
  { title: "New sign-up", body: "lena@fable.studio joined the Pro plan", time: "now" },
  { title: "Build queued", body: "api · 3 jobs ahead of yours", time: "now" },
  { title: "Comment resolved", body: "Theo closed “Hero spacing”", time: "now" },
];

export default function Demo({ gap, peek, shrink, bounce }: { gap: number; peek: number; shrink: number; bounce: number }) {
  const [items, setItems] = useState(START);
  const [n, setN] = useState(0);
  const add = () => {
    const next = MORE[n % MORE.length];
    setItems((l) => [{ ...next, id: `x${n}` }, ...l].slice(0, 6));
    setN(n + 1);
  };
  return (
    <div className="flex min-h-64 w-full flex-col items-center justify-end gap-4 py-4">
      <ToastStack items={items} onDismiss={(id) => setItems((l) => l.filter((i) => i.id !== id))} gap={gap} peek={peek} shrink={shrink} bounce={bounce} />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={add}
          className="h-10 rounded-lg border bg-card px-3.5 text-sm font-medium shadow-card transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Add notification
        </button>
        {items.length === 0 && (
          <button
            type="button"
            onClick={() => setItems(START)}
            className="h-10 rounded-lg px-3.5 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
