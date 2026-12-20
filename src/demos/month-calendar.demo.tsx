import type { BlockMeta } from "@/gallery/types";
import { MonthCalendar } from "@/blocks/month-calendar";

export const meta: BlockMeta = {
  slug: "month-calendar",
  title: "Month calendar",
  category: "app-components",
  interaction: "Press",
  layout: "wide",
  description: "A business month view with deliveries, payments and meetings as tinted chips. Press a day to see its agenda; months slide and the grid works from the keyboard.",
  controls: [
    { name: "maxChips", label: "Chips per day", type: "range", min: 1, max: 3, default: 2 },
    { name: "weekStartsOn", label: "Week starts", type: "select", options: ["Sunday", "Monday"], default: "Sunday" },
    { name: "shadeWeekends", label: "Shade weekends", type: "boolean", default: true },
    { name: "agenda", label: "Agenda", type: "boolean", default: true },
  ],
};

export default function Demo({ maxChips, weekStartsOn, shadeWeekends, agenda }: { maxChips: number; weekStartsOn: "Sunday" | "Monday"; shadeWeekends: boolean; agenda: boolean }) {
  return <MonthCalendar maxChips={maxChips} weekStartsOn={weekStartsOn === "Monday" ? 1 : 0} shadeWeekends={shadeWeekends} agenda={agenda} className="max-w-5xl self-start" />;
}
