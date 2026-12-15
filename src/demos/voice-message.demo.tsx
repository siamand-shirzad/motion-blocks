import type { BlockMeta } from "@/gallery/types";
import { VoiceMessage, type VoiceClip } from "@/blocks/voice-message";

export const meta: BlockMeta = {
  slug: "voice-message",
  title: "Voice message",
  category: "App components",
  interaction: "Press",
  description: "Record a voice note with a live waveform and send it as a playable bubble with scrubbing and speed control. Playback is simulated, so no audio is needed.",
  controls: [
    { name: "bars", label: "Waveform bars", type: "range", min: 20, max: 56, default: 36 },
    { name: "microphone", label: "Use real microphone level", type: "boolean", default: false },
  ],
};

const wave = (seed: number, n = 48) =>
  Array.from({ length: n }, (_, i) => 0.2 + 0.7 * Math.abs(Math.sin(i * 0.5 + seed) * Math.cos(i * 0.17 + seed * 2)));

const CLIPS: VoiceClip[] = [
  { id: "a", duration: 14, peaks: wave(1), author: "Maya", time: "9:41 AM" },
  { id: "b", duration: 7, peaks: wave(4), mine: true, time: "9:43 AM" },
];

export default function Demo({ bars, microphone }: { bars: number; microphone: boolean }) {
  return <VoiceMessage defaultClips={CLIPS} bars={bars} microphone={microphone} />;
}
