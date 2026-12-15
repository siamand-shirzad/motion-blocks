import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import type { BlockMeta } from "@/gallery/types";
import { ThinkingOrb } from "@/blocks/thinking-orb";

export const meta: BlockMeta = {
  slug: "thinking-orb",
  title: "Thinking orb",
  category: "Feedback & status",
  interaction: "Hover",
  description: "A glassy, living orb for a voice or AI assistant. Hover to wake it, press to keep it listening.",
  controls: [
    { name: "size", label: "Size", type: "range", min: 64, max: 200, default: 128, unit: "px" },
    { name: "speed", label: "Speed", type: "range", min: 0.2, max: 3, step: 0.1, default: 1 },
    { name: "energy", label: "Hover energy", type: "range", min: 0, max: 100, default: 70 },
  ],
};

export default function Demo({ size, speed, energy }: { size: number; speed: number; energy: number }) {
  const [listening, setListening] = useState(false);
  return (
    <div className="flex flex-col items-center gap-3">
      <ThinkingOrb size={size} speed={speed} energy={energy} pressed={listening} onPressedChange={setListening} label={listening ? "Stop listening" : "Start listening"} />
      <div className="relative h-5 w-48 overflow-hidden text-center text-sm">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.p
            key={String(listening)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={listening ? "font-medium" : "text-muted-foreground"}
          >
            {listening ? "Listening…" : "Tap to talk"}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
