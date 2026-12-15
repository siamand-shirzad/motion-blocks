import type { BlockMeta } from "@/gallery/types";
import { ConfirmSend } from "@/blocks/confirm-send";

export const meta: BlockMeta = {
  slug: "confirm-send",
  title: "Confirm send",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A send button that asks for a second tap before it fires, then launches its paper plane and lands on “Sent”. Good for emails to many people.",
  controls: [
    { name: "confirmWindow", label: "Confirm window", type: "range", min: 1000, max: 6000, step: 250, default: 3000, unit: "ms" },
    { name: "sendTime", label: "Send time", type: "range", min: 300, max: 3000, step: 100, default: 1100, unit: "ms" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

export default function Demo({ confirmWindow, sendTime, bounce }: { confirmWindow: number; sendTime: number; bounce: number }) {
  return (
    <div className="flex w-80 max-w-full flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card">
      <div className="text-sm">
        <p className="text-xs text-muted-foreground">To: All customers (2,418)</p>
        <p className="mt-1 font-medium">Our spring collection is here</p>
        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">New colours, lighter fabrics and free shipping on every order this week.</p>
      </div>
      <div className="flex justify-end">
        <ConfirmSend confirmWindow={confirmWindow} sendTime={sendTime} bounce={bounce} label="Send campaign" />
      </div>
    </div>
  );
}
