import type { BlockMeta } from "@/gallery/types";
import { ChatPoll, type PollOption } from "@/blocks/chat-poll";

export const meta: BlockMeta = {
  slug: "chat-poll",
  title: "Chat poll",
  category: "app-components",
  interaction: "Press",
  description: "A poll message for group chats. Vote to reveal animated result bars; tap again to retract. Single or multiple choice, and it can be closed.",
  controls: [
    { name: "multiple", label: "Multiple choice", type: "boolean", default: false },
    { name: "closed", label: "Closed", type: "boolean", default: false },
  ],
};

const OPTIONS: PollOption[] = [
  { id: "a", label: "Monday, 7:30 AM", votes: 5, voters: ["MK", "JR", "AL"] },
  { id: "b", label: "Tuesday, 7:30 AM", votes: 3, voters: ["PB", "NS"] },
  { id: "c", label: "Wednesday afternoon", votes: 2, voters: ["TW"] },
  { id: "d", label: "Can't make it that week", votes: 1, voters: ["IC"] },
];

export default function Demo({ multiple, closed }: { multiple: boolean; closed: boolean }) {
  return <ChatPoll key={String(multiple)} author="Maya Kline" question="When should we do the stock count?" options={OPTIONS} multiple={multiple} closed={closed} />;
}
