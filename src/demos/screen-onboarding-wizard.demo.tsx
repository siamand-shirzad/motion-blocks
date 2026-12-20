import type { BlockMeta } from "@/gallery/types";
import { ScreenOnboardingWizard } from "@/blocks/screen-onboarding-wizard";

export const meta: BlockMeta = {
  slug: "screen-onboarding-wizard",
  title: "Onboarding wizard",
  category: "app-screens",
  interaction: "Press",
  layout: "screen",
  description: "Four-step setup (workspace, role, invites, look) with a progress rail, slide transitions that mirror in RTL, and a live preview that updates with every choice.",
  controls: [
    { name: "defaultName", label: "Workspace name", type: "text", default: "Northwind Studio" },
    { name: "maxInvites", label: "Max invites", type: "range", min: 2, max: 10, default: 6 },
  ],
};

export default function Demo({ defaultName, maxInvites }: { defaultName: string; maxInvites: number }) {
  return <ScreenOnboardingWizard defaultName={defaultName} maxInvites={maxInvites} />;
}
