import type { BlockMeta } from "@/gallery/types";
import { AiCredentialSetup } from "@/blocks/ai-credential-setup";

export const meta: BlockMeta = {
  slug: "ai-credential-setup",
  title: "AI credential setup",
  category: "AI interfaces",
  interaction: "Type",
  description: "Paste a bot token and signing secret into masked fields with reveal toggles and live format checks, then Connect runs the verify steps. Try svc-demo-0123456789abcdefghijklmn and 0123456789abcdef0123456789abcdef.",
  controls: [
    { name: "stepMs", label: "Step time", type: "range", min: 200, max: 2000, step: 100, default: 900, unit: "ms" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 32, default: 20, unit: "px" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ stepMs, corner, sound }: { stepMs: number; corner: number; sound: boolean }) {
  return <AiCredentialSetup stepMs={stepMs} corner={corner} sound={sound} />;
}
