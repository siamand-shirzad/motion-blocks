import type { BlockMeta } from "@/gallery/types";
import { AiExpiredApproval, type ApprovalStatus } from "@/blocks/ai-expired-approval";

export const meta: BlockMeta = {
  slug: "ai-expired-approval",
  title: "AI expired approval",
  category: "ai-interfaces",
  interaction: "Press",
  description: "An approval request with a draining countdown ring that lapses when unanswered. Switch between Waiting, Expired, Timed out, Failed and Approved.",
  controls: [
    { name: "status", label: "State", type: "select", options: ["Waiting", "Expired", "Timed out", "Failed", "Approved"], default: "Waiting" },
    { name: "seconds", label: "Countdown", type: "range", min: 5, max: 30, default: 12, unit: "s" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

export default function Demo({ status, seconds, sound }: { status: string; seconds: number; sound: boolean }) {
  return <AiExpiredApproval status={status as ApprovalStatus} seconds={seconds} sound={sound} />;
}
