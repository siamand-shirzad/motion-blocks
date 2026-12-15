import type { BlockMeta } from "@/gallery/types";
import { Roster } from "@/blocks/roster";

export const meta: BlockMeta = {
  slug: "roster",
  title: "Roster",
  category: "Lists & gestures",
  interaction: "Select",
  description: "Pick people for a task: each avatar pops into a stack that slides to make room and folds into a +N chip past a limit.",
  controls: [
    { name: "maxStack", label: "Stack limit", type: "range", min: 2, max: 6, default: 4 },
    { name: "overlap", label: "Overlap", type: "range", min: 0, max: 16, default: 10, unit: "px" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 45 },
  ],
};

const team = [
  { id: "ava", name: "Ava Thompson", role: "Design lead" },
  { id: "leo", name: "Leo Martins", role: "Frontend engineer" },
  { id: "mia", name: "Mia Chen", role: "Product manager" },
  { id: "noah", name: "Noah Fischer", role: "Backend engineer" },
  { id: "zara", name: "Zara Okafor", role: "Research" },
  { id: "eli", name: "Eli Rossi", role: "QA" },
];

export default function Demo({ maxStack, overlap, bounce }: { maxStack: number; overlap: number; bounce: number }) {
  return <Roster label="Launch review" people={team} defaultValue={["ava", "mia"]} maxStack={maxStack} overlap={overlap} bounce={bounce} />;
}
