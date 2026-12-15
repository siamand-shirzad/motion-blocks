// Tab bar: a floating bottom navigation bar for phones. The chosen tab grows a
// tinted pill that slides over from the previous one and unfolds its label
// beside the icon; the icon gives a small hop when you press it. Badges count
// unread items. Built as an ARIA tablist (arrow keys, Home/End, mirrored in
// RTL); every target is at least 44px tall.

import { useId, useState, type ComponentType, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, Compass, House, Inbox, User } from "lucide-react";

import { cn } from "@/lib/cn";

export type TabBarItem = { id: string; label: string; icon: ComponentType<{ className?: string }>; badge?: number };

export type TabBarProps = {
  items?: TabBarItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** Unfold the active tab's label next to its icon. */
  showLabels?: boolean;
  /** Spring liveliness, 0 to 100. */
  bounce?: number;
  /** Corner radius of the bar in px. */
  corner?: number;
  label?: string;
  className?: string;
};

const DEFAULT_ITEMS: TabBarItem[] = [
  { id: "home", label: "Home", icon: House },
  { id: "explore", label: "Explore", icon: Compass },
  { id: "inbox", label: "Inbox", icon: Inbox, badge: 3 },
  { id: "alerts", label: "Alerts", icon: Bell },
  { id: "profile", label: "Profile", icon: User },
];

export function TabBar({
  items = DEFAULT_ITEMS,
  value: controlled,
  defaultValue,
  onChange,
  showLabels = true,
  bounce = 35,
  corner = 26,
  label = "Main",
  className,
}: TabBarProps) {
  const pillId = useId();
  const [inner, setInner] = useState(defaultValue ?? items[0]?.id);
  const value = controlled ?? inner;
  const index = Math.max(0, items.findIndex((i) => i.id === value));
  const [hop, setHop] = useState(0);
  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.38 };

  const select = (i: number, focus = false) => {
    const item = items[i];
    if (!item) return;
    setInner(item.id);
    onChange?.(item.id);
    setHop((h) => h + 1);
    if (focus) document.getElementById(`${pillId}-${item.id}`)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const keys: Record<string, number> = {
      [rtl ? "ArrowLeft" : "ArrowRight"]: index + 1,
      [rtl ? "ArrowRight" : "ArrowLeft"]: index - 1,
      Home: 0,
      End: items.length - 1,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    select((keys[e.key] + items.length) % items.length, true);
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      style={{ borderRadius: corner }}
      className={cn("flex items-center gap-1 border bg-card p-1.5 shadow-raised", className)}
    >
      {items.map((item, i) => {
        const active = i === index;
        const Icon = item.icon;
        return (
          <motion.button
            key={item.id}
            id={`${pillId}-${item.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={item.badge ? `${item.label}, ${item.badge} unread` : item.label}
            tabIndex={active ? 0 : -1}
            onClick={() => select(i)}
            layout
            transition={spring}
            whileTap={{ scale: 0.92 }}
            style={{ borderRadius: Math.max(0, corner - 6) }}
            className={cn(
              "relative flex h-11 min-w-11 select-none items-center justify-center px-3 text-sm font-medium",
              "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              active ? "text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={pillId}
                transition={spring}
                style={{ borderRadius: Math.max(0, corner - 6) }}
                className="absolute inset-0 bg-accent"
              />
            )}
            <motion.span
              key={active ? `on-${hop}` : "off"}
              className="relative"
              initial={active ? { y: 0, scale: 1 } : false}
              animate={active ? { y: [0, -5, 0], scale: [1, 1.12, 1] } : { y: 0, scale: 1 }}
              transition={{ duration: 0.42, ease: "easeOut" }}
            >
              <Icon className="size-5" />
              {item.badge ? (
                <span className="absolute -end-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-primary-foreground ring-2 ring-card">
                  {item.badge}
                </span>
              ) : null}
            </motion.span>
            <AnimatePresence initial={false}>
              {active && showLabels && (
                <motion.span
                  key="label"
                  className="relative overflow-hidden whitespace-nowrap"
                  initial={{ width: 0, opacity: 0, marginInlineStart: 0 }}
                  animate={{ width: "auto", opacity: 1, marginInlineStart: 8 }}
                  exit={{ width: 0, opacity: 0, marginInlineStart: 0 }}
                  transition={spring}
                  aria-hidden
                >
                  {item.label}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        );
      })}
    </div>
  );
}
