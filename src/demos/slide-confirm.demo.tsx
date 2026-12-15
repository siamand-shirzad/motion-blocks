import type { BlockMeta } from "@/gallery/types";
import { SlideConfirm } from "@/blocks/slide-confirm";

export const meta: BlockMeta = {
  slug: "slide-confirm",
  title: "Slide to confirm",
  category: "Inputs & controls",
  interaction: "Drag",
  description: "Drag the handle to the end to approve a payment or other weighty action; short of the threshold it springs back. Enter or Space confirms from the keyboard.",
  controls: [
    { name: "threshold", label: "Threshold", type: "range", min: 50, max: 100, default: 80, unit: "%" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
    { name: "label", label: "Label", type: "text", default: "Slide to pay $48.20" },
  ],
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export default function Demo({ threshold, bounce, label }: { threshold: number; bounce: number; label: string }) {
  return (
    <div className="flex w-full max-w-xs flex-col items-center gap-3">
      <div className="w-full text-center">
        <p className="text-sm font-medium">Blue Bottle Coffee</p>
        <p className="text-xs text-muted-foreground">Visa ending 4242</p>
      </div>
      <SlideConfirm label={label} confirmedLabel="Paid" threshold={threshold} bounce={bounce} onConfirm={() => wait(900)} />
    </div>
  );
}
