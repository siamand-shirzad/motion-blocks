import type { BlockMeta } from "@/gallery/types";
import { StepperVertical, type StepperVerticalStep } from "@/blocks/stepper-vertical";

export const meta: BlockMeta = {
  slug: "stepper-vertical",
  title: "Vertical stepper",
  category: "Steppers & morphing",
  interaction: "Press",
  description: "A column of setup steps joined by a rail. The active step opens its body, finished steps fold into a summary you can reopen, and the rail fills as you go.",
  controls: [
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "rail", label: "Rail", type: "select", options: ["solid", "dashed"], default: "solid" },
    { name: "freeNavigation", label: "Free navigation", type: "boolean", default: false },
  ],
};

const STEPS: StepperVerticalStep[] = [
  { title: "Create workspace", description: "Name it and choose a URL.", summary: "Northwind · northwind.app", content: "Your workspace holds every board, doc and teammate." },
  { title: "Invite teammates", description: "Add people by email.", summary: "3 invites sent", content: "Teammates get an email with a link that expires in 7 days." },
  { title: "Connect calendar", description: "Sync your meetings.", summary: "Google Calendar", content: "We only read free and busy times, never event details." },
];

export default function Demo({ bounce, rail, freeNavigation }: { bounce: number; rail: "solid" | "dashed"; freeNavigation: boolean }) {
  return (
    <div className="flex w-full justify-center">
      <StepperVertical steps={STEPS} bounce={bounce} rail={rail} freeNavigation={freeNavigation} className="w-80" />
    </div>
  );
}
