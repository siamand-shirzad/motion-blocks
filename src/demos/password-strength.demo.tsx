import type { BlockMeta } from "@/gallery/types";
import { PasswordStrength } from "@/blocks/password-strength";

export const meta: BlockMeta = {
  slug: "password-strength",
  title: "Password strength",
  category: "Feedback & status",
  interaction: "Type",
  description: "A new-password field with a segmented meter that fills and changes colour as you type, a verdict that rolls to the new word, and rules that tick themselves off.",
  controls: [
    { name: "segments", label: "Segments", type: "range", min: 3, max: 6, default: 4 },
    { name: "minLength", label: "Min length", type: "range", min: 6, max: 16, default: 8 },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 150, default: 60, unit: "ms" },
    { name: "rules", label: "Rules", type: "boolean", default: true },
  ],
};

export default function Demo({ segments, minLength, stagger, rules }: { segments: number; minLength: number; stagger: number; rules: boolean }) {
  return <PasswordStrength defaultValue="sunset" segments={segments} minLength={minLength} stagger={stagger} rules={rules} label="Create a password" />;
}
