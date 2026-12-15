import type { BlockMeta } from "@/gallery/types";
import { PasswordReveal } from "@/blocks/pass-reveal";

export const meta: BlockMeta = {
  slug: "pass-reveal",
  title: "Password reveal",
  category: "Inputs & controls",
  interaction: "Press",
  description: "A password field whose eye opens and closes as you toggle it; the text resolves out of a blur, and an optional countdown ring masks it again.",
  controls: [
    { name: "autoHide", label: "Auto-hide", type: "range", min: 0, max: 10, default: 5, unit: "s" },
    { name: "blur", label: "Blur", type: "range", min: 0, max: 12, default: 6, unit: "px" },
    { name: "spread", label: "Spread", type: "range", min: 0, max: 0.6, step: 0.05, default: 0.25, unit: "em" },
  ],
};

export default function Demo({ autoHide, blur, spread }: { autoHide: number; blur: number; spread: number }) {
  return (
    <div className="flex w-full max-w-xs flex-col gap-3">
      <PasswordReveal defaultValue="correct-horse-battery" autoHide={autoHide} blur={blur} spread={spread} label="Wi-Fi password" />
      <p className="text-xs text-muted-foreground">Network: Studio 5G · WPA3</p>
    </div>
  );
}
