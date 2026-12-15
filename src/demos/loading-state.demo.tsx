import type { BlockMeta } from "@/gallery/types";
import { LoadingState } from "@/blocks/loading-state";

export const meta: BlockMeta = {
  slug: "loading-state",
  title: "Loading state",
  category: "Feedback & status",
  interaction: "Loading",
  description: "A button that carries an async action from start to finish: spinner while it works, then a check or a shake, then back to rest.",
  controls: [
    { name: "outcome", label: "Outcome", type: "select", options: ["success", "error", "random"], default: "success" },
    { name: "duration", label: "Task length", type: "range", min: 400, max: 4000, step: 100, default: 1800, unit: "ms" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 24, default: 12, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
  ],
};

export default function Demo({ outcome, duration, corner, bounce }: { outcome: "success" | "error" | "random"; duration: number; corner: number; bounce: number }) {
  const action = () =>
    new Promise<void>((resolve, reject) => {
      const fail = outcome === "error" || (outcome === "random" && Math.random() < 0.4);
      window.setTimeout(() => (fail ? reject(new Error("Build failed")) : resolve()), duration);
    });
  return (
    <div className="flex flex-col items-center gap-3">
      <LoadingState action={action} corner={corner} bounce={bounce} />
      <p className="text-xs text-muted-foreground">acme-web · production</p>
    </div>
  );
}
