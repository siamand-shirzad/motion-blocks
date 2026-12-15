import type { BlockMeta } from "@/gallery/types";
import { Checklist } from "@/blocks/checklist";

export const meta: BlockMeta = {
  slug: "checklist",
  title: "Checklist",
  category: "Lists & gestures",
  interaction: "Press",
  description: "To-do rows whose box swells, tick draws in and label strikes through as you check them, with a progress bar that springs along and a header that says when you're done.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 50 },
    { name: "strike", label: "Strike through", type: "boolean", default: true },
    { name: "progress", label: "Progress header", type: "boolean", default: true },
  ],
};

const ITEMS = [
  { id: "domain", label: "Connect your domain", description: "acme.studio" },
  { id: "team", label: "Invite two teammates" },
  { id: "launch", label: "Publish the launch page" },
];

export default function Demo({ bounce, strike, progress }: { bounce: number; strike: boolean; progress: boolean }) {
  return <Checklist items={ITEMS} defaultValue={["domain"]} title="Set up your workspace" bounce={bounce} strike={strike} progress={progress} />;
}
