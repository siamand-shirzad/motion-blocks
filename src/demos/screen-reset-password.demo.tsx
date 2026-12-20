import type { BlockMeta } from "@/gallery/types";
import { ScreenResetPassword } from "@/blocks/screen-reset-password";

export const meta: BlockMeta = {
  slug: "screen-reset-password",
  title: "Reset password",
  category: "app-screens",
  interaction: "Type",
  layout: "screen",
  description: "Request, email-sent and new-password states in one card. Steps slide past each other with a progress rail and an illustration that reacts to each stage.",
  controls: [
    { name: "minLength", label: "Min length", type: "range", min: 6, max: 14, default: 8 },
    { name: "cooldown", label: "Resend cooldown", type: "range", min: 5, max: 60, default: 20, unit: "s" },
  ],
};

export default function Demo({ minLength, cooldown }: { minLength: number; cooldown: number }) {
  return <ScreenResetPassword minLength={minLength} cooldown={cooldown} />;
}
