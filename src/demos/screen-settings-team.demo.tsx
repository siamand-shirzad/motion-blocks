import type { BlockMeta } from "@/gallery/types";
import { ScreenSettingsTeam } from "@/blocks/screen-settings-team";

export const meta: BlockMeta = {
  slug: "screen-settings-team",
  title: "Team settings",
  category: "App screens",
  interaction: "Press",
  layout: "screen",
  description: "Members list with role menus and removal with undo, a seat meter, pending invitations and an invite dialog with an email chip input.",
  controls: [
    { name: "seats", label: "Seats", type: "range", min: 8, max: 25, step: 1, default: 10 },
    { name: "role", label: "Invite role", type: "select", options: ["Admin", "Member", "Viewer"], default: "Member" },
  ],
};

export default function Demo({ seats, role }: { seats: number; role: "Admin" | "Member" | "Viewer" }) {
  return <ScreenSettingsTeam seats={seats} defaultInviteRole={role} />;
}
