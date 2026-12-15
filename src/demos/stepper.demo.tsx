import type { BlockMeta } from "@/gallery/types";
import { Stepper } from "@/blocks/stepper";

export const meta: BlockMeta = {
  slug: "stepper",
  title: "Stepper",
  category: "Navigation & layout",
  interaction: "Press",
  description: "A multi-step progress header with Back and Continue: connectors fill on a spring, finished steps draw a tick, and the content slides the way you're going.",
  controls: [
    { name: "count", label: "Steps", type: "range", min: 3, max: 5, default: 4 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 40 },
    { name: "slide", label: "Slide", type: "range", min: 0, max: 80, default: 32, unit: "px" },
    { name: "labels", label: "Labels", type: "boolean", default: true },
  ],
};

const STEPS = [
  { title: "Account", content: "Pick a workspace name and the email you sign in with." },
  { title: "Team", content: "Invite the people you work with; you can add more later." },
  { title: "Plan", content: "Start on the free plan or try Pro for 14 days." },
  { title: "Payment", content: "Add a card. You won't be charged until the trial ends." },
  { title: "Review", content: "Check everything over, then create the workspace." },
];

export default function Demo({ count, bounce, slide, labels }: { count: number; bounce: number; slide: number; labels: boolean }) {
  return <Stepper key={count} steps={STEPS.slice(0, count)} defaultStep={1} bounce={bounce} slide={slide} labels={labels} finishLabel="Create workspace" />;
}
