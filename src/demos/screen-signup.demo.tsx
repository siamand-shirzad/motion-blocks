import type { BlockMeta } from "@/gallery/types";
import { ScreenSignup } from "@/blocks/screen-signup";

export const meta: BlockMeta = {
  slug: "screen-signup",
  title: "Sign up",
  category: "app-screens",
  interaction: "Type",
  layout: "screen",
  description: "Account creation with a live password strength meter and rule checklist, plan picker with a sliding highlight, terms checkbox and inline validation.",
  controls: [
    { name: "minLength", label: "Min length", type: "range", min: 6, max: 14, default: 8 },
    { name: "showAside", label: "Benefits panel", type: "boolean", default: true },
  ],
};

export default function Demo({ minLength, showAside }: { minLength: number; showAside: boolean }) {
  return <ScreenSignup minLength={minLength} showAside={showAside} />;
}
