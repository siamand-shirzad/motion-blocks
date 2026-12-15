// Activity stack: notifications that rest as a neat pile and fan into a list.
// Tap the pile (or "Show all") to expand it; swipe any notification sideways
// to dismiss it and the rest close the gap on springs. Each row also has a
// dismiss button that appears on hover or focus, and Delete / Backspace on a
// focused row dismisses it. Collapsing, expanding and dismissals are announced
// through a polite live region. Swipes work toward either side in LTR and RTL.

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, Calendar, GitPullRequest, MessageSquare, RotateCcw, Star, X, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type ActivityKind = "comment" | "review" | "event" | "star" | "alert";
export type ActivityItem = { id: string; kind: ActivityKind; title: string; body: string; time: string };

export type ActivityStackProps = {
  items?: ActivityItem[];
  onDismiss?: (item: ActivityItem) => void;
  /** How far each card behind the front one peeks out while stacked, in px. */
  peek?: number;
  /** Distance in px a swipe must travel to dismiss. */
  threshold?: number;
  /** Start expanded. */
  defaultExpanded?: boolean;
  label?: string;
  className?: string;
};

const ICONS: Record<ActivityKind, { icon: LucideIcon; tone: string }> = {
  comment: { icon: MessageSquare, tone: "var(--chart-1)" },
  review: { icon: GitPullRequest, tone: "var(--chart-4)" },
  event: { icon: Calendar, tone: "var(--chart-2)" },
  star: { icon: Star, tone: "var(--chart-3)" },
  alert: { icon: Bell, tone: "var(--chart-5)" },
};

const DEFAULT_ITEMS: ActivityItem[] = [
  { id: "1", kind: "review", title: "Lena requested your review", body: "feat: faster image uploads (#482)", time: "2m" },
  { id: "2", kind: "comment", title: "Omar replied in #design", body: "Love the new empty states, ship it", time: "14m" },
  { id: "3", kind: "event", title: "Sprint planning in 30 min", body: "Room 4B · Google Meet", time: "28m" },
  { id: "4", kind: "star", title: "motion-blocks got 12 stars", body: "Trending in TypeScript today", time: "1h" },
];

const ROW_H = 60;
const GAP = 8;

export function ActivityStack({ items = DEFAULT_ITEMS, onDismiss, peek = 10, threshold = 100, defaultExpanded = false, label = "Activity", className }: ActivityStackProps) {
  const [list, setList] = useState(items);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [announce, setAnnounce] = useState("");
  const exitDir = useRef<Record<string, number>>({});
  const dragged = useRef(false);
  const listRef = useRef<HTMLUListElement>(null);
  /** After a keyboard dismissal, move focus to a neighbouring row. */
  const focusNeighbour = (from: Element | null) => {
    const li = from?.closest("li");
    const next = (li?.nextElementSibling ?? li?.previousElementSibling) as HTMLElement | null;
    requestAnimationFrame(() => (next?.isConnected ? next : listRef.current?.closest("div")?.parentElement?.querySelector("button"))?.focus());
  };

  const dismiss = (item: ActivityItem, dir = 1) => {
    exitDir.current[item.id] = dir;
    setList((l) => l.filter((x) => x.id !== item.id));
    setAnnounce(`Dismissed: ${item.title}`);
    onDismiss?.(item);
  };
  const toggle = (next = !expanded) => {
    setExpanded(next);
    setAnnounce(next ? `Showing ${list.length} notifications` : "Notifications stacked");
  };

  const stackedDepth = Math.min(list.length, 3);
  const height = list.length === 0 ? ROW_H : expanded ? list.length * (ROW_H + GAP) - GAP : ROW_H + (stackedDepth - 1) * peek;

  return (
    <div className={cn("flex w-72 flex-col gap-2", className)}>
      <div className="flex items-center justify-between px-1">
        <p className="text-sm font-semibold">
          {label} <span className="font-normal text-muted-foreground">· {list.length}</span>
        </p>
        {list.length > 1 && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => toggle()}
            className="-me-2 h-10 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {expanded ? "Stack" : "Show all"}
          </button>
        )}
      </div>
      <div className={cn("-mx-2 px-2", expanded && "max-h-52 overflow-x-hidden overflow-y-auto overscroll-contain")}>
        <motion.ul ref={listRef} aria-label={label} className="relative" initial={false} animate={{ height }} transition={{ type: "spring", stiffness: 400, damping: 36 }}>
          {list.length === 0 && (
            <li className="absolute inset-0 flex items-center justify-between rounded-2xl border border-dashed ps-4 pe-1 text-sm text-muted-foreground">
              You're all caught up
              <button
                type="button"
                onClick={() => {
                  setList(items);
                  requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>("li[tabindex='0']")?.focus());
                }}
                aria-label="Restore notifications"
                className="flex size-10 items-center justify-center rounded-xl hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <RotateCcw className="size-4" />
              </button>
            </li>
          )}
          <AnimatePresence initial={false}>
            {list.map((item, k) => {
              const { icon: Icon, tone } = ICONS[item.kind];
              const hidden = !expanded && k >= 3;
              const interactive = expanded || k === 0;
              return (
                <motion.li
                  key={item.id}
                  tabIndex={interactive ? 0 : -1}
                  aria-hidden={!interactive || undefined}
                  aria-label={`${item.title}. ${item.body}. ${item.time} ago`}
                  drag={interactive ? "x" : false}
                  dragSnapToOrigin
                  dragElastic={0.7}
                  onDragStart={() => (dragged.current = true)}
                  onDragEnd={(_, info) => {
                    if (Math.abs(info.offset.x) > threshold || Math.abs(info.velocity.x) > 600) dismiss(item, Math.sign(info.offset.x || info.velocity.x));
                  }}
                  onClick={() => {
                    if (dragged.current) return void (dragged.current = false);
                    if (!expanded && list.length > 1) toggle(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Delete" || e.key === "Backspace") {
                      e.preventDefault();
                      focusNeighbour(e.currentTarget);
                      dismiss(item);
                    } else if (e.key === "Enter" && !expanded && list.length > 1) toggle(true);
                  }}
                  initial={{ opacity: 0, y: -12, scale: 0.96 }}
                  animate={{
                    y: expanded ? k * (ROW_H + GAP) : Math.min(k, 2) * peek,
                    scale: expanded ? 1 : 1 - Math.min(k, 3) * 0.05,
                    opacity: hidden ? 0 : expanded || k === 0 ? 1 : 1 - k * 0.2,
                  }}
                  exit={{ x: (exitDir.current[item.id] ?? 1) * 360, opacity: 0, transition: { duration: 0.28, ease: [0.3, 0, 0.6, 1] } }}
                  transition={{ type: "spring", stiffness: 420, damping: 34, delay: expanded ? k * 0.03 : 0 }}
                  style={{ zIndex: list.length - k, height: ROW_H, transformOrigin: "50% 100%" }}
                  className={cn(
                    "group absolute inset-x-0 top-0 flex touch-pan-y select-none items-center gap-3 rounded-2xl border bg-card ps-3 pe-1 shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    interactive ? "cursor-grab active:cursor-grabbing" : "pointer-events-none",
                  )}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `color-mix(in oklch, ${tone} 18%, transparent)`, color: tone }}>
                    <Icon className="size-4" />
                  </span>
                  <span className={cn("flex min-w-0 flex-1 flex-col transition-opacity", !expanded && k > 0 && "opacity-0")}>
                    <span className="truncate text-sm font-medium">{item.title}</span>
                    <span className="truncate text-xs text-muted-foreground">{item.body}</span>
                  </span>
                  <span className="text-[11px] text-muted-foreground group-hover:hidden group-focus-within:hidden">{item.time}</span>
                  <button
                    type="button"
                    tabIndex={interactive ? 0 : -1}
                    aria-label={`Dismiss ${item.title}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (e.detail === 0) focusNeighbour(e.currentTarget);
                      dismiss(item);
                    }}
                    className="hidden size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:flex focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 group-hover:flex group-focus-within:flex"
                  >
                    <X className="size-4" />
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </motion.ul>
      </div>
      <p className="sr-only" aria-live="polite">{announce}</p>
    </div>
  );
}
