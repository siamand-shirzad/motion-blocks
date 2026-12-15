import type { BlockMeta } from "@/gallery/types";
import { CopyField } from "@/blocks/copy-field";

export const meta: BlockMeta = {
  slug: "copy-field",
  title: "Copy field",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A read-only value with a copy button: the icon springs into a tick, a highlight sweeps the text and a small label floats up. Secrets can stay masked until hovered.",
  controls: [
    { name: "resetAfter", label: "Reset after", type: "range", min: 600, max: 4000, step: 100, default: 1800, unit: "ms" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 50 },
    { name: "mask", label: "Mask the API key", type: "boolean", default: true },
  ],
};

export default function Demo({ resetAfter, bounce, mask }: { resetAfter: number; bounce: number; mask: boolean }) {
  return (
    <div className="flex w-full max-w-xs flex-col gap-4">
      <CopyField label="Invite link" value="https://acme.studio/join/7f3K-q9Lx" resetAfter={resetAfter} bounce={bounce} />
      <CopyField label="API key" value="acme_pk_51Hq8LmE2vRbT0cX9aYw" mask={mask} resetAfter={resetAfter} bounce={bounce} />
    </div>
  );
}
