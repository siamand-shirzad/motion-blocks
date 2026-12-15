import type { BlockMeta } from "@/gallery/types";
import { Toaster, useToast, type ToastInput } from "@/blocks/toasts";

export const meta: BlockMeta = {
  slug: "toasts",
  title: "Toasts",
  category: "Feedback & status",
  interaction: "Press",
  description: "Lightweight notifications that spring in from an edge, drain a progress line and dismiss themselves. Hover a toast to pause it.",
  controls: [
    { name: "position", label: "Position", type: "select", options: ["bottom", "top"], default: "bottom" },
    { name: "duration", label: "Duration", type: "range", min: 1500, max: 8000, step: 500, default: 4000, unit: "ms" },
    { name: "limit", label: "Max visible", type: "range", min: 1, max: 5, default: 3 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
  ],
};

const SAMPLES: Record<string, ToastInput[]> = {
  success: [
    { tone: "success", title: "Changes saved", description: "Your profile is up to date." },
    { tone: "success", title: "Invoice sent", description: "Acme Corp will receive it shortly." },
  ],
  error: [
    { tone: "error", title: "Upload failed", description: "quarterly-report.pdf is over 25 MB." },
    { tone: "error", title: "Payment declined", description: "Try another card or contact your bank." },
  ],
  info: [
    { tone: "info", title: "New comment", description: "Jordan replied in #design-review." },
    { tone: "info", title: "Sync scheduled", description: "We'll back up your workspace at 2:00 AM." },
  ],
};

function Buttons() {
  const { push } = useToast();
  const fire = (kind: string) => {
    const list = SAMPLES[kind];
    push(list[Math.floor(Math.random() * list.length)]);
  };
  const btn =
    "h-10 rounded-lg border bg-card px-3.5 text-sm font-medium shadow-card transition-colors hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <button type="button" className={btn} onClick={() => fire("success")}>Save</button>
      <button type="button" className={btn} onClick={() => fire("error")}>Upload</button>
      <button type="button" className={btn} onClick={() => fire("info")}>Notify</button>
    </div>
  );
}

export default function Demo({ position, duration, limit, bounce }: { position: "top" | "bottom"; duration: number; limit: number; bounce: number }) {
  return (
    <div className="relative flex h-72 w-full max-w-md items-center justify-center overflow-hidden rounded-xl">
      <Toaster position={position} duration={duration} limit={limit} bounce={bounce}>
        <Buttons />
      </Toaster>
    </div>
  );
}
