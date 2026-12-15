import type { BlockMeta } from "@/gallery/types";
import { ThinkingLoader } from "@/blocks/thinking-loader";

export const meta: BlockMeta = {
  slug: "thinking-loader",
  title: "Thinking loader",
  category: "Feedback & status",
  interaction: "Loading",
  description: "A one-line AI status: a turning spark beside a verb that changes every few seconds, letters rising in one by one, with a running timer.",
  controls: [
    { name: "glyph", label: "Glyph", type: "select", options: ["spark", "orbit"], default: "spark" },
    { name: "interval", label: "Word every", type: "range", min: 1000, max: 5000, step: 100, default: 2200, unit: "ms" },
    { name: "stagger", label: "Letter stagger", type: "range", min: 0, max: 80, default: 28, unit: "ms" },
    { name: "showTimer", label: "Timer", type: "boolean", default: true },
  ],
};

export default function Demo({ glyph, interval, stagger, showTimer }: { glyph: "spark" | "orbit"; interval: number; stagger: number; showTimer: boolean }) {
  return (
    <div className="flex w-72 flex-col gap-3">
      <div className="ms-auto rounded-2xl rounded-ee-md bg-muted px-3.5 py-2 text-sm">Summarise the Q3 board deck</div>
      <ThinkingLoader glyph={glyph} interval={interval} stagger={stagger} showTimer={showTimer} words={["Thinking", "Opening Q3-board.pdf", "Reading 24 slides", "Pulling the key numbers", "Drafting a summary"]} />
    </div>
  );
}
