import { useState } from "react";

import type { BlockMeta } from "@/gallery/types";
import { Pull } from "@/blocks/pull";

export const meta: BlockMeta = {
  slug: "pull",
  title: "Pull to refresh",
  category: "Lists & gestures",
  interaction: "Drag",
  description: "A stretchy card that refreshes its list when you pull it down from the top. Works with touch and with a mouse drag; dots light up as you near the line.",
  controls: [
    { name: "dots", label: "Dots", type: "range", min: 3, max: 10, default: 8 },
    { name: "threshold", label: "Pull distance", type: "range", min: 48, max: 110, default: 72, unit: "px" },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 32, default: 22, unit: "px" },
  ],
};

type Mail = { id: number; from: string; subject: string; time: string; tone: string };

const INCOMING: Omit<Mail, "id" | "time">[] = [
  { from: "Priya Shah", subject: "Launch checklist is ready for review", tone: "var(--chart-2)" },
  { from: "Leo Okafor", subject: "Re: API rate limits", tone: "var(--chart-3)" },
  { from: "Studio Weekly", subject: "Five layouts worth stealing", tone: "var(--chart-5)" },
  { from: "Ana Souza", subject: "Interview notes from Tuesday", tone: "var(--chart-1)" },
];

const START: Mail[] = [
  { id: 1, from: "Maya Chen", subject: "New homepage draft", time: "9:12", tone: "var(--chart-4)" },
  { id: 2, from: "Billing", subject: "Your December invoice", time: "8:40", tone: "var(--chart-1)" },
  { id: 3, from: "Tom Becker", subject: "Campaign numbers are in", time: "Yesterday", tone: "var(--chart-3)" },
  { id: 4, from: "Jonas Berg", subject: "Deploy went out clean", time: "Yesterday", tone: "var(--chart-2)" },
  { id: 5, from: "Emma Wright", subject: "Customer call recap", time: "Mon", tone: "var(--chart-5)" },
];

export default function Demo({ dots, threshold, corner }: { dots: number; threshold: number; corner: number }) {
  const [mail, setMail] = useState(START);
  const [fresh, setFresh] = useState<number | null>(null);

  const refresh = () =>
    new Promise<void>((resolve) =>
      setTimeout(() => {
        const id = Date.now();
        setFresh(id);
        setMail((m) => [{ ...INCOMING[m.length % INCOMING.length], id, time: "Now" }, ...m]);
        resolve();
      }, 1100),
    );

  return (
    <div className="w-full max-w-xs">
      <Pull onRefresh={refresh} dots={dots} threshold={threshold} corner={corner} height={250}>
        <div className="flex items-center justify-between px-4 pb-1 pt-3">
          <span className="text-sm font-semibold">Inbox</span>
          <span className="text-[11px] text-muted-foreground">Pull down to refresh</span>
        </div>
        <ul>
          {mail.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 px-4 py-2.5 text-start transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold" style={{ color: m.tone, background: `color-mix(in oklch, ${m.tone} 16%, var(--card))` }}>
                  {m.from[0]}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium">{m.from}</span>
                    <span className={m.id === fresh ? "font-medium text-primary" : "text-muted-foreground"}>{m.time}</span>
                  </span>
                  <span className="truncate text-xs text-muted-foreground">{m.subject}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Pull>
    </div>
  );
}
