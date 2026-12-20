import type { BlockMeta } from "@/gallery/types";
import { DatePicker } from "@/blocks/date-picker";

export const meta: BlockMeta = {
  slug: "date-picker",
  title: "Date picker",
  category: "app-components",
  interaction: "Press",
  description: "A date field that opens a month calendar. Months slide in, the selection glides between days, presets sit under the grid, and the whole grid works from the keyboard.",
  controls: [
    { name: "weekStartsOn", label: "Week starts", type: "select", options: ["Sunday", "Monday"], default: "Sunday" },
    { name: "presets", label: "Presets", type: "boolean", default: true },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
  ],
};

const iso = (offset: number) => {
  const n = new Date();
  return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate() + offset)).toISOString().slice(0, 10);
};

export default function Demo({ weekStartsOn, presets, bounce }: { weekStartsOn: "Sunday" | "Monday"; presets: boolean; bounce: number }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <DatePicker label="Delivery date" defaultValue={iso(3)} min={iso(0)} weekStartsOn={weekStartsOn === "Monday" ? 1 : 0} presets={presets} bounce={bounce} />
      <p className="text-xs text-muted-foreground">Past days are unavailable</p>
    </div>
  );
}
