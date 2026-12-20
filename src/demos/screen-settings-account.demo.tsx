import type { BlockMeta } from "@/gallery/types";
import { ScreenSettingsAccount } from "@/blocks/screen-settings-account";

export const meta: BlockMeta = {
  slug: "screen-settings-account",
  title: "Account settings",
  category: "app-screens",
  interaction: "Press",
  layout: "screen",
  description: "Settings menu with profile form, password change with strength meter, session list and a danger zone whose delete dialog needs a typed phrase.",
  controls: [
    { name: "confirmPhrase", label: "Delete phrase", type: "text", default: "delete my account" },
    { name: "saveDelay", label: "Save delay", type: "range", min: 0, max: 3000, step: 100, default: 900, unit: "ms" },
  ],
};

export default function Demo({ confirmPhrase, saveDelay }: { confirmPhrase: string; saveDelay: number }) {
  return <ScreenSettingsAccount confirmPhrase={confirmPhrase || "delete my account"} saveDelay={saveDelay} />;
}
