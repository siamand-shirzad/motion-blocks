import type { BlockMeta } from "@/gallery/types";
import { FeedbackBar } from "@/blocks/feedback-bar";

export const meta: BlockMeta = {
  slug: "feedback-bar",
  title: "Feedback bar",
  category: "Feedback & status",
  interaction: "Press",
  description: "A “Was this helpful?” strip that grows into a short comment box tuned to your answer, then folds into a thank-you.",
  controls: [
    { name: "askComment", label: "Ask for a comment", type: "boolean", default: true },
    { name: "question", label: "Question", type: "text", default: "Was this page helpful?" },
    { name: "corner", label: "Corner", type: "range", min: 4, max: 28, default: 16, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 25 },
  ],
};

export default function Demo({ askComment, question, corner, bounce }: { askComment: boolean; question: string; corner: number; bounce: number }) {
  return (
    <div className="flex min-h-56 w-full max-w-sm flex-col items-center justify-center gap-4">
      <div className="w-full space-y-1.5 px-2" aria-hidden>
        <p className="text-xs font-medium text-muted-foreground">Docs › Webhooks › Retries</p>
        <div className="h-2 w-11/12 rounded-full bg-muted" />
        <div className="h-2 w-9/12 rounded-full bg-muted" />
      </div>
      <FeedbackBar askComment={askComment} question={question} corner={corner} bounce={bounce} />
    </div>
  );
}
