import { useEffect, useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { DayAgenda, type AgendaEvent } from "@/blocks/day-agenda";

export const meta: BlockMeta = {
  slug: "day-agenda",
  title: "Day agenda",
  category: "app-components",
  interaction: "Press",
  layout: "wide",
  description: "A day timeline with a live now-line and overlapping events packed into lanes. Press an event to open its details.",
  controls: [
    { name: "hourHeight", label: "Hour height", type: "range", min: 40, max: 96, default: 56, unit: "px" },
    { name: "simulate", label: "Run the clock fast", type: "boolean", default: true },
  ],
};

const EVENTS: AgendaEvent[] = [
  { id: "1", title: "Stand-up", start: "08:30", end: "09:00", place: "Warehouse office", tone: 2 },
  { id: "2", title: "Truck arrival: gypsum board", start: "09:00", end: "10:30", place: "Dock 2", tone: 3 },
  { id: "3", title: "Supplier call: Northline Metals", start: "09:30", end: "10:15", place: "Phone", tone: 1 },
  { id: "4", title: "Quote review, Harbor Lofts", start: "10:30", end: "11:30", place: "Meeting room", tone: 1 },
  { id: "5", title: "Cycle count", start: "11:00", end: "12:30", place: "Aisles 4 and 5", tone: 5 },
  { id: "6", title: "Lunch", start: "12:30", end: "13:30", tone: 4 },
  { id: "7", title: "Site visit: Linden Street", start: "14:00", end: "16:00", place: "42 Linden Street", tone: 2 },
  { id: "8", title: "Invoice run", start: "16:00", end: "17:00", place: "Finance", tone: 4 },
];

export default function Demo({ hourHeight, simulate }: { hourHeight: number; simulate: boolean }) {
  // A fake clock that starts at 10:20 and runs 1 minute per 600 ms, so the line is visibly alive.
  const [minute, setMinute] = useState(10 * 60 + 20);
  useEffect(() => {
    if (!simulate) return;
    const id = window.setInterval(() => setMinute((m) => (m >= 17 * 60 + 30 ? 8 * 60 + 15 : m + 1)), 600);
    return () => window.clearInterval(id);
  }, [simulate]);
  const fake = new Date();
  fake.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
  return (
    <div className="w-full max-w-md">
      <DayAgenda events={EVENTS} now={simulate ? fake : undefined} hourHeight={hourHeight} height={300} />
    </div>
  );
}
