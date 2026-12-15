import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RotateCcw } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { Thinking } from "@/blocks/thinking";

export const meta: BlockMeta = {
  slug: "thinking",
  title: "Thinking",
  category: "Feedback & status",
  interaction: "Press",
  description: "The collapsible reasoning row of an AI answer: steps arrive one by one, then it folds into “Thought for 6s”. Press the header to reopen it.",
  controls: [
    { name: "stepDelay", label: "Step delay", type: "range", min: 300, max: 2500, step: 100, default: 1100, unit: "ms" },
    { name: "autoCollapse", label: "Fold when done", type: "boolean", default: true },
    { name: "shimmer", label: "Shimmer", type: "boolean", default: true },
  ],
};

export default function Demo({ stepDelay, autoCollapse, shimmer }: { stepDelay: number; autoCollapse: boolean; shimmer: boolean }) {
  const [run, setRun] = useState(0);
  const [answered, setAnswered] = useState(false);
  return (
    <div className="flex w-80 flex-col gap-3">
      <div className="ms-auto max-w-[85%] rounded-2xl rounded-ee-md bg-muted px-3.5 py-2 text-sm">How long does a refund take?</div>
      <Thinking key={run} stepDelay={stepDelay} autoCollapse={autoCollapse} shimmer={shimmer} onDone={() => setAnswered(true)} />
      <AnimatePresence>
        {answered && (
          <motion.p
            key={`a-${run}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="text-sm leading-relaxed"
          >
            Card refunds land in 5–10 business days. Store credit is available right away.
          </motion.p>
        )}
      </AnimatePresence>
      <button
        type="button"
        onClick={() => {
          setAnswered(false);
          setRun((r) => r + 1);
        }}
        className="-ms-2 flex h-10 w-max items-center gap-1.5 rounded-lg px-2 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <RotateCcw className="size-3.5" /> Ask again
      </button>
    </div>
  );
}
