import type { BlockMeta } from "@/gallery/types";
import { LikeButton } from "@/blocks/like";

export const meta: BlockMeta = {
  slug: "like",
  title: "Like",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A heart toggle that pops, throws a ring of colour and rolls its count up. Unliking deflates it without fuss.",
  controls: [
    { name: "size", label: "Size", type: "range", min: 16, max: 40, default: 22, unit: "px" },
    { name: "particles", label: "Particles", type: "range", min: 0, max: 16, default: 8 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 60 },
  ],
};

export default function Demo({ size, particles, bounce }: { size: number; particles: number; bounce: number }) {
  return (
    <article className="w-72 rounded-2xl border bg-card p-4 shadow-card">
      <div className="flex items-center gap-2.5">
        <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">NO</span>
        <div className="text-sm leading-tight">
          <p className="font-medium">Nora Okafor</p>
          <p className="text-xs text-muted-foreground">Product designer · 3h</p>
        </div>
      </div>
      <p className="mt-3 text-sm">Shipped the new onboarding flow today. Setup time dropped from 9 minutes to under 3.</p>
      <div className="-ms-2.5 mt-2 flex items-center">
        <LikeButton count={1204} size={size} particles={particles} bounce={bounce} />
      </div>
    </article>
  );
}
