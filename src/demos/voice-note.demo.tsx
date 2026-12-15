import type { BlockMeta } from "@/gallery/types";
import { VoiceNote } from "@/blocks/voice-note";

export const meta: BlockMeta = {
  slug: "voice-note",
  title: "Voice note",
  category: "Media & players",
  interaction: "Press",
  description: "A chat voice message: press play and the waveform fills as it counts down. Drag the waveform to seek and tap the pill to change speed.",
  controls: [
    { name: "duration", label: "Length", type: "range", min: 5, max: 120, default: 23, unit: "s" },
    { name: "bars", label: "Bars", type: "range", min: 16, max: 56, default: 36 },
    { name: "corner", label: "Corner", type: "range", min: 6, max: 28, default: 20, unit: "px" },
  ],
};

export default function Demo({ duration, bars, corner }: { duration: number; bars: number; corner: number }) {
  return <VoiceNote duration={duration} bars={bars} corner={corner} sender="Maya" sentAt="9:41 AM" />;
}
