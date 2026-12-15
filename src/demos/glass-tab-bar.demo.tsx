import { useState } from "react";
import { House, Library, Radio } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { GlassTabBar } from "@/blocks/glass-tab-bar";

export const meta: BlockMeta = {
  slug: "glass-tab-bar",
  title: "Glass tab bar",
  category: "iOS & Liquid Glass",
  interaction: "Press",
  description: "The floating iOS 26 tab bar: a glass capsule whose selection flows between tabs like liquid. Tap a tab, or press and scrub across the bar.",
  controls: [
    { name: "stretch", label: "Stretch", type: "range", min: 0, max: 100, default: 65 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 35 },
    { name: "refraction", label: "Refraction", type: "range", min: 0, max: 60, default: 34, unit: "px" },
    { name: "search", label: "Search button", type: "boolean", default: true },
  ],
};

const TABS = [
  { id: "home", label: "Home", icon: <House /> },
  { id: "radio", label: "Radio", icon: <Radio /> },
  { id: "library", label: "Library", icon: <Library /> },
];

const SHELVES: Record<string, { title: string; items: { name: string; hue: string[] }[] }> = {
  home: { title: "Made for you", items: [{ name: "Morning Run", hue: ["--chart-3", "--chart-5"] }, { name: "Deep Focus", hue: ["--chart-1", "--chart-2"] }, { name: "Late Night", hue: ["--chart-4", "--chart-1"] }, { name: "Sunday", hue: ["--chart-2", "--chart-3"] }] },
  radio: { title: "Live now", items: [{ name: "Pulse FM", hue: ["--chart-5", "--chart-4"] }, { name: "Coastline", hue: ["--chart-2", "--chart-1"] }, { name: "Static Hour", hue: ["--chart-1", "--chart-4"] }, { name: "Groove 24", hue: ["--chart-3", "--chart-2"] }] },
  library: { title: "Recently added", items: [{ name: "Golden Hour", hue: ["--chart-3", "--chart-4"] }, { name: "Blue Room", hue: ["--chart-1", "--chart-5"] }, { name: "Paper Moons", hue: ["--chart-4", "--chart-2"] }, { name: "Field Notes", hue: ["--chart-2", "--chart-5"] }] },
};

export default function Demo({ stretch, bounce, refraction, search }: { stretch: number; bounce: number; refraction: number; search: boolean }) {
  const [tab, setTab] = useState("home");
  const shelf = SHELVES[tab];
  return (
    <div className="relative isolate h-64 w-80 max-w-full overflow-hidden rounded-3xl border bg-background">
      {/* Content scrolls under the floating bar, so the glass has colour to bend. */}
      <div id={`tabs-demo-${tab}`} role="tabpanel" aria-labelledby={`tabs-demo-tab-${tab}`} className="h-full overflow-y-auto p-4 pb-24">
        <p className="mb-3 text-sm font-semibold">{shelf.title}</p>
        <div className="grid grid-cols-2 gap-3">
          {shelf.items.map((item) => (
            <div key={item.name}>
              <div className="aspect-square rounded-xl shadow-card" style={{ background: `radial-gradient(circle at 30% 25%, var(${item.hue[0]}), var(${item.hue[1]}) 75%)` }} />
              <p className="mt-1 truncate text-xs font-medium">{item.name}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-3 flex justify-center">
        <GlassTabBar tabs={TABS} value={tab} onValueChange={setTab} label="Music" panelPrefix="tabs-demo" stretch={stretch} bounce={bounce} refraction={refraction} search={search} />
      </div>
    </div>
  );
}
