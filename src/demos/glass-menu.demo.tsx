import { useState } from "react";
import { BellOff, Copy, Pin, Reply, Search, Trash2, UserRound } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { GlassMenu } from "@/blocks/glass-menu";

export const meta: BlockMeta = {
  slug: "glass-menu",
  title: "Glass menu",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "A Liquid Glass menu that grows out of its trigger. Tap the round button, or press and hold the message: it lifts, and you can slide onto an item and let go.",
  controls: [
    { name: "holdDelay", label: "Hold delay", type: "range", min: 200, max: 900, step: 50, default: 450, unit: "ms" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "lift", label: "Lift", type: "range", min: 0, max: 12, default: 5, unit: "%" },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 30, unit: "px" },
  ],
};

const MESSAGE_ACTIONS = [
  { id: "reply", label: "Reply", icon: <Reply /> },
  { id: "copy", label: "Copy", icon: <Copy /> },
  { id: "pin", label: "Pin", icon: <Pin /> },
  { id: "delete", label: "Delete", icon: <Trash2 />, destructive: true },
];
const CHAT_ACTIONS = [
  { id: "contact", label: "Contact info", icon: <UserRound /> },
  { id: "search", label: "Search chat", icon: <Search /> },
  { id: "mute", label: "Mute", icon: <BellOff /> },
];

export default function Demo({ holdDelay, bounce, lift, refraction }: { holdDelay: number; bounce: number; lift: number; refraction: number }) {
  const [status, setStatus] = useState("Hold the message, or tap ⋯");
  const tuning = { bounce, refraction };
  return (
    <div className="relative isolate h-64 w-80 max-w-full overflow-hidden rounded-3xl p-4">
      <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "linear-gradient(160deg, var(--chart-4), var(--chart-1) 55%, var(--chart-2))" }}>
        <div className="absolute inset-0 opacity-30" style={{ background: "radial-gradient(circle at 20% 80%, var(--chart-3), transparent 45%), repeating-linear-gradient(45deg, var(--background) 0 1px, transparent 1px 14px)" }} />
      </div>
      <div className="flex items-start justify-between gap-3">
        <GlassMenu label="Message from Maya" items={MESSAGE_ACTIONS} onSelect={(i) => setStatus(`${i.label}: “Dinner at 7?”`)} holdDelay={holdDelay} lift={lift} {...tuning}>
          <div className="max-w-44 rounded-2xl rounded-es-md bg-card px-3.5 py-2 text-sm shadow-card">
            <p className="text-xs font-semibold text-primary">Maya</p>
            <p>Are we still on for dinner at 7? I booked the corner table.</p>
          </div>
        </GlassMenu>
        <GlassMenu label="Chat options" items={CHAT_ACTIONS} onSelect={(i) => setStatus(i.label)} {...tuning} />
      </div>
      <p className="absolute inset-x-4 bottom-3 text-center text-xs font-medium text-primary-foreground drop-shadow-sm" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
