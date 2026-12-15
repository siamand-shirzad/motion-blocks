import { useState } from "react";
import { Camera, FileText, Mic, MapPin, Image } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { Radial } from "@/blocks/radial";

export const meta: BlockMeta = {
  slug: "radial",
  title: "Radial",
  category: "Navigation & layout",
  interaction: "Press",
  description: "A round action button that fans its actions out along an arc, one after another, with labels on hover or focus.",
  controls: [
    { name: "radius", label: "Radius", type: "range", min: 64, max: 110, default: 84, unit: "px" },
    { name: "spread", label: "Arc", type: "range", min: 90, max: 200, default: 160, unit: "°" },
    { name: "stagger", label: "Stagger", type: "range", min: 0, max: 90, default: 35, unit: "ms" },
  ],
};

export default function Demo({ radius, spread, stagger }: { radius: number; spread: number; stagger: number }) {
  const [last, setLast] = useState("Tap + to attach something");
  const pick = (what: string) => () => setLast(`Added ${what.toLowerCase()}`);
  const actions = [
    { label: "Photo", icon: Image, onSelect: pick("Photo") },
    { label: "Camera", icon: Camera, onSelect: pick("Camera shot") },
    { label: "Voice note", icon: Mic, onSelect: pick("Voice note") },
    { label: "Location", icon: MapPin, onSelect: pick("Location") },
    { label: "Document", icon: FileText, onSelect: pick("Document") },
  ];
  return (
    <div className="flex min-h-[15rem] flex-col items-center justify-end gap-3 pb-1">
      <Radial label="Attach" actions={actions} radius={radius} spread={spread} stagger={stagger} />
      <p className="text-xs text-muted-foreground" aria-live="polite">{last}</p>
    </div>
  );
}
