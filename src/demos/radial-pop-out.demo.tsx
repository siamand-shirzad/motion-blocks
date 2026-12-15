import { useState } from "react";
import { Bookmark, Heart, MessageCircle, Phone, Share2, UserPlus } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { RadialPopOut } from "@/blocks/radial-pop-out";

export const meta: BlockMeta = {
  slug: "radial-pop-out",
  title: "Radial pop-out",
  category: "Navigation & layout",
  interaction: "Hover",
  description: "Hover an avatar and its quick actions spiral out into a ring around it; the one under the pointer swells and its neighbours lean away. Focus or tap opens it too.",
  controls: [
    { name: "radius", label: "Radius", type: "range", min: 52, max: 90, default: 66, unit: "px" },
    { name: "spin", label: "Spin", type: "range", min: 0, max: 270, default: 90, unit: "°" },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 80, default: 30, unit: "ms" },
  ],
};

export default function Demo({ radius, spin, stagger }: { radius: number; spin: number; stagger: number }) {
  const [last, setLast] = useState("Hover Ava's avatar");
  const act = (what: string) => () => setLast(what);
  const actions = [
    { label: "Message", icon: MessageCircle, onSelect: act("Opened a chat with Ava") },
    { label: "Call", icon: Phone, onSelect: act("Calling Ava…") },
    { label: "Follow", icon: UserPlus, onSelect: act("You follow Ava now") },
    { label: "Like", icon: Heart, onSelect: act("Liked Ava's last post") },
    { label: "Share profile", icon: Share2, onSelect: act("Profile link copied") },
    { label: "Save", icon: Bookmark, onSelect: act("Saved to Contacts") },
  ];
  return (
    <div className="flex flex-col items-center gap-1">
      <RadialPopOut name="Ava Thompson" initials="AT" actions={actions} radius={radius} spin={spin} stagger={stagger} />
      <p className="text-xs text-muted-foreground" aria-live="polite">{last}</p>
    </div>
  );
}
