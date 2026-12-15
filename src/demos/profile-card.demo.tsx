import type { BlockMeta } from "@/gallery/types";
import { ProfileCard } from "@/blocks/profile-card";

export const meta: BlockMeta = {
  slug: "profile-card",
  title: "Profile card",
  category: "Cards & surfaces",
  interaction: "Hover",
  description: "A profile card that tilts toward the pointer in 3D, with the avatar floating above the surface and a soft glare that follows the light.",
  controls: [
    { name: "tilt", label: "Tilt", type: "range", min: 0, max: 20, default: 10, unit: "°" },
    { name: "glare", label: "Glare", type: "boolean", default: true },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 32, default: 22, unit: "px" },
  ],
};

export default function Demo({ tilt, glare, corner }: { tilt: number; glare: boolean; corner: number }) {
  return <ProfileCard key={tilt} tilt={tilt} glare={glare} corner={corner} />;
}
