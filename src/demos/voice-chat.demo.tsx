import type { BlockMeta } from "@/gallery/types";
import { VoiceChat } from "@/blocks/voice-chat";

export const meta: BlockMeta = {
  slug: "voice-chat",
  title: "Voice chat",
  category: "Media & players",
  interaction: "Press",
  description: "A voice assistant's call screen: press the orb and it listens, thinks and speaks, swelling with every syllable while the caption follows along.",
  controls: [
    { name: "sensitivity", label: "Sensitivity", type: "range", min: 0, max: 100, default: 55 },
    { name: "tone", label: "Colour", type: "select", options: ["primary", "chart-2", "chart-4"], default: "primary" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
  ],
};

export default function Demo({ sensitivity, tone, bounce }: { sensitivity: number; tone: "primary" | "chart-2" | "chart-4"; bounce: number }) {
  return <VoiceChat agent="Atlas" sensitivity={sensitivity} tone={tone} bounce={bounce} />;
}
