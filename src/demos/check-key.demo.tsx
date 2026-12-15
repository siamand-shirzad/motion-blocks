import type { BlockMeta } from "@/gallery/types";
import { CheckKey } from "@/blocks/check-key";

export const meta: BlockMeta = {
  slug: "check-key",
  title: "Check key",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A checkbox built like a mechanical keycap: it travels down when pressed, stays sunk and tinted when checked, and draws its own tick.",
  controls: [
    { name: "depth", label: "Travel", type: "range", min: 2, max: 12, default: 6, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 2, max: 22, default: 10, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 50 },
  ],
};

export default function Demo({ depth, corner, bounce }: { depth: number; corner: number; bounce: number }) {
  const common = { depth, corner, bounce };
  return (
    <fieldset className="flex w-72 flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card">
      <legend className="sr-only">Email me about</legend>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Email me about</p>
      <CheckKey {...common} label="Mentions" description="When someone @mentions you" defaultChecked />
      <CheckKey {...common} label="Replies" description="Replies to your comments" />
      <CheckKey {...common} label="Weekly digest" description="Every Monday at 9:00 AM" />
    </fieldset>
  );
}
