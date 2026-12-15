// Line sidebar: a quiet navigation list hung from a thin rail. A bright segment
// on the rail glides to whichever item the pointer (or keyboard focus) is on,
// stretching as it travels, and drifts back to the current page when the
// pointer leaves. Each item also carries a short tick that grows toward its
// label. The rail sits on the inline start, so it moves to the right in RTL.
// Items are real links/buttons with aria-current on the active page.

import { useLayoutEffect, useRef, useState, type ComponentType } from "react";
import { motion } from "motion/react";
import { ChartLine, FolderKanban, Inbox, LayoutDashboard, Settings, Users } from "lucide-react";

import { cn } from "@/lib/cn";

export type LineSidebarItem = { id: string; label: string; icon?: ComponentType<{ className?: string }>; count?: number };
export type LineSidebarSection = { title: string; items: LineSidebarItem[] };

export type LineSidebarProps = {
  sections?: LineSidebarSection[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** Rail and segment thickness in px. */
  thickness?: number;
  /** Spring liveliness of the gliding segment, 0 to 100. */
  bounce?: number;
  showIcons?: boolean;
  label?: string;
  className?: string;
};

const DEFAULT_SECTIONS: LineSidebarSection[] = [
  {
    title: "Workspace",
    items: [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      { id: "inbox", label: "Inbox", icon: Inbox, count: 4 },
      { id: "projects", label: "Projects", icon: FolderKanban },
    ],
  },
  {
    title: "Company",
    items: [
      { id: "people", label: "People", icon: Users },
      { id: "reports", label: "Reports", icon: ChartLine },
      { id: "settings", label: "Settings", icon: Settings },
    ],
  },
];

export function LineSidebar({
  sections = DEFAULT_SECTIONS,
  value: controlled,
  defaultValue,
  onChange,
  thickness = 2,
  bounce = 30,
  showIcons = true,
  label = "Sidebar",
  className,
}: LineSidebarProps) {
  const [inner, setInner] = useState(defaultValue ?? sections[0]?.items[0]?.id);
  const value = controlled ?? inner;
  const [hovered, setHovered] = useState<string | null>(null);
  const target = hovered ?? value;

  const root = useRef<HTMLElement>(null);
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const [seg, setSeg] = useState<{ y: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const el = target ? refs.current.get(target) : undefined;
      if (el) setSeg({ y: el.offsetTop + 6, h: el.offsetHeight - 12 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (root.current) ro.observe(root.current);
    return () => ro.disconnect();
  }, [target, sections]);

  return (
    <nav
      ref={root}
      aria-label={label}
      onPointerLeave={() => setHovered(null)}
      className={cn("relative w-56 py-1 ps-4", className)}
    >
      {/* The rail and the segment that rides it. */}
      <span aria-hidden className="absolute inset-y-0 start-0 rounded-full bg-border" style={{ width: thickness }} />
      {seg && (
        <motion.span
          aria-hidden
          className="absolute start-0 top-0 rounded-full bg-primary"
          style={{ width: thickness, boxShadow: `0 0 ${thickness * 5}px var(--primary)` }}
          initial={false}
          animate={{ y: seg.y, height: seg.h, opacity: hovered && hovered !== value ? 0.7 : 1 }}
          transition={{ type: "spring", bounce: bounce / 200, visualDuration: 0.32 }}
        />
      )}
      {sections.map((section, si) => (
        <div key={section.title} className={cn(si > 0 && "mt-4")}>
          <p className="mb-1 ps-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">{section.title}</p>
          <ul className="flex flex-col">
            {section.items.map((item) => {
              const active = item.id === value;
              const lit = item.id === target;
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    ref={(el) => {
                      if (el) refs.current.set(item.id, el);
                      else refs.current.delete(item.id);
                    }}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onPointerEnter={() => setHovered(item.id)}
                    onFocus={() => setHovered(item.id)}
                    onBlur={() => setHovered(null)}
                    onClick={() => {
                      setInner(item.id);
                      onChange?.(item.id);
                    }}
                    className={cn(
                      "group flex h-10 w-full select-none items-center gap-2.5 rounded-lg pe-2 text-start text-sm transition-colors duration-200",
                      "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      active ? "font-medium text-foreground" : "text-muted-foreground",
                      lit && !active && "text-foreground",
                    )}
                  >
                    <motion.span
                      aria-hidden
                      className={cn("h-px shrink-0 rounded-full", active ? "bg-primary" : "bg-border")}
                      initial={false}
                      animate={{ width: lit ? 14 : 6 }}
                      transition={{ type: "spring", bounce: bounce / 200, visualDuration: 0.28 }}
                    />
                    {showIcons && Icon && (
                      <Icon className={cn("size-4 shrink-0 transition-colors", active || lit ? "text-primary" : "text-muted-foreground")} />
                    )}
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.count ? (
                      <span className="rounded-full bg-muted px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">{item.count}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
