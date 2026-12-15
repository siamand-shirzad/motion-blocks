import type { BlockMeta } from "@/gallery/types";
import { AiAutocomplete } from "@/blocks/ai-autocomplete";

export const meta: BlockMeta = {
  slug: "ai-autocomplete",
  title: "AI autocomplete",
  category: "Inputs & controls",
  interaction: "Type",
  description: "A text field that offers to finish your sentence: pause and a ghost suggestion unfurls word by word; Tab accepts, typing the same letters consumes it, Escape dismisses.",
  controls: [
    { name: "delay", label: "Pause before", type: "range", min: 0, max: 1200, step: 50, default: 450, unit: "ms" },
    { name: "wordStagger", label: "Word stagger", type: "range", min: 0, max: 120, default: 45, unit: "ms" },
    { name: "shimmer", label: "Thinking shimmer", type: "boolean", default: true },
  ],
};

export default function Demo({ delay, wordStagger, shimmer }: { delay: number; wordStagger: number; shimmer: boolean }) {
  return (
    <div className="flex w-full max-w-80 flex-col gap-2">
      <p className="px-1 text-xs text-muted-foreground">Reply to Sam · Q3 proposal</p>
      <AiAutocomplete label="Reply" defaultValue="Hi Sam, hope your week is going well. Thanks for" delay={delay} wordStagger={wordStagger} shimmer={shimmer} />
    </div>
  );
}
