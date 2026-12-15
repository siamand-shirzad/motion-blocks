import type { BlockMeta } from "@/gallery/types";
import { DotLoader } from "@/blocks/dot-loader";

export const meta: BlockMeta = {
  slug: "dot-loader",
  title: "Dot loader",
  category: "Feedback & status",
  interaction: "Loading",
  description: "A row of dots that ripple while something loads: a typing-style wave, a soft pulse, or a chase.",
  controls: [
    { name: "variant", label: "Style", type: "select", options: ["wave", "pulse", "chase"], default: "wave" },
    { name: "count", label: "Dots", type: "range", min: 2, max: 7, default: 3 },
    { name: "size", label: "Size", type: "range", min: 4, max: 16, default: 8, unit: "px" },
    { name: "duration", label: "Cycle", type: "range", min: 0.6, max: 2.4, step: 0.1, default: 1.2, unit: "s" },
  ],
};

export default function Demo({ variant, count, size, duration }: { variant: "wave" | "pulse" | "chase"; count: number; size: number; duration: number }) {
  return (
    <div className="flex flex-col items-center gap-6">
      <DotLoader variant={variant} count={count} size={size} duration={duration} />
      <div className="flex items-end gap-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">MJ</span>
        <div className="flex h-10 items-center rounded-2xl rounded-es-md bg-muted px-4">
          <DotLoader variant={variant} count={count} size={Math.min(size, 7)} duration={duration} tone="muted" label="Maya is typing" />
        </div>
      </div>
    </div>
  );
}
