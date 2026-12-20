import type { BlockMeta } from "@/gallery/types";
import { SalesLeaderboard, type Seller } from "@/blocks/sales-leaderboard";

export const meta: BlockMeta = {
  slug: "sales-leaderboard",
  title: "Sales leaderboard",
  category: "app-components",
  interaction: "Hover",
  description: "Ranked sellers with animated bars and medals. Switch the period to watch rows re-rank and amounts count; hover a row for team share.",
  controls: [
    { name: "limit", label: "Rows", type: "range", min: 3, max: 7, default: 5 },
    { name: "stiffness", label: "Bar spring", type: "range", min: 60, max: 260, default: 120 },
  ],
};

const SELLERS: Seller[] = [
  { id: "1", name: "Jonas Reyes", amounts: { week: 18400, month: 71200, quarter: 198500 } },
  { id: "2", name: "Priya Bhatt", amounts: { week: 22150, month: 64800, quarter: 205900 } },
  { id: "3", name: "Carter Hughes", amounts: { week: 9600, month: 58300, quarter: 171000 } },
  { id: "4", name: "Lena Fischer", amounts: { week: 14250, month: 49900, quarter: 143200 } },
  { id: "5", name: "Omar Haddad", amounts: { week: 6800, month: 33100, quarter: 120400 } },
  { id: "6", name: "Ines Costa", amounts: { week: 11900, month: 29700, quarter: 88600 } },
  { id: "7", name: "Will Tanaka", amounts: { week: 3100, month: 18200, quarter: 61700 } },
];

export default function Demo({ limit, stiffness }: { limit: number; stiffness: number }) {
  return (
    <div className="w-full max-w-sm">
      <SalesLeaderboard sellers={SELLERS} limit={limit} stiffness={stiffness} defaultPeriod="month" />
    </div>
  );
}
