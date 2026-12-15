// Collapsing sidebar: an app shell whose sidebar folds down to an icon rail at
// the press of the toggle. The width springs, labels slide and fade out
// beneath the icons, the workspace name tucks behind its logo, and the active
// item's highlight reshapes to fit. Collapsed, each icon still names itself in
// a tooltip on hover or focus. The toggle is a button with aria-expanded; the
// panel icon mirrors in RTL, where the sidebar sits on the right.

import { useId, useState, type ComponentType, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChartLine, FolderKanban, Inbox, LayoutDashboard, PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { cn } from "@/lib/cn";

export type CollapsingSidebarItem = { id: string; label: string; icon: ComponentType<{ className?: string }> };

export type CollapsingSidebarProps = {
  items?: CollapsingSidebarItem[];
  workspace?: string;
  user?: { name: string; email: string };
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Open width in px; the rail is always 60px. */
  expandedWidth?: number;
  /** Spring liveliness, 0 to 100. */
  bounce?: number;
  /** Corner radius of the shell in px. */
  corner?: number;
  /** The page shown beside the sidebar. */
  children?: ReactNode;
  className?: string;
};

const RAIL = 60;

const DEFAULT_ITEMS: CollapsingSidebarItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "reports", label: "Reports", icon: ChartLine },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function CollapsingSidebar({
  items = DEFAULT_ITEMS,
  workspace = "Northwind",
  user = { name: "Jamie Rivera", email: "jamie@northwind.co" },
  value: controlled,
  defaultValue,
  onChange,
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onCollapsedChange,
  expandedWidth = 196,
  bounce = 20,
  corner = 18,
  children,
  className,
}: CollapsingSidebarProps) {
  const panelId = useId();
  const pillId = useId();
  const [innerCollapsed, setInnerCollapsed] = useState(defaultCollapsed);
  const collapsed = collapsedProp ?? innerCollapsed;
  const [inner, setInner] = useState(defaultValue ?? items[0]?.id);
  const value = controlled ?? inner;
  const [tip, setTip] = useState<string | null>(null);

  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.36 };
  const label = {
    initial: { opacity: 0, filter: "blur(3px)" },
    animate: { opacity: 1, filter: "blur(0px)", transition: { ...spring, delay: 0.06 } },
    exit: { opacity: 0, filter: "blur(3px)", transition: { duration: 0.12 } },
  };

  const toggle = () => {
    setInnerCollapsed(!collapsed);
    onCollapsedChange?.(!collapsed);
  };
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const row = "relative flex h-10 w-full shrink-0 items-center rounded-xl text-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div style={{ borderRadius: corner }} className={cn("flex h-72 w-full overflow-hidden border bg-card shadow-card", className)}>
      <motion.aside
        id={panelId}
        aria-label="Sidebar"
        initial={false}
        animate={{ width: collapsed ? RAIL : expandedWidth }}
        transition={spring}
        className="flex shrink-0 flex-col gap-1 border-e bg-muted/50 p-2.5"
      >
        <div className="mb-1 flex h-10 items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
            {workspace[0]}
          </span>
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.span key="ws" {...label} className="truncate text-sm font-semibold">
                {workspace}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <nav className="flex flex-col gap-0.5">
          {items.map((item) => {
            const active = item.id === value;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={collapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  setInner(item.id);
                  onChange?.(item.id);
                }}
                onPointerEnter={() => setTip(item.id)}
                onPointerLeave={() => setTip(null)}
                onFocus={() => setTip(item.id)}
                onBlur={() => setTip(null)}
                className={cn(row, active ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {active && <motion.span layoutId={pillId} transition={spring} className="absolute inset-0 rounded-xl bg-card shadow-card" />}
                <span className="relative flex w-10 shrink-0 justify-center">
                  <Icon className={cn("size-[18px]", active && "text-primary")} />
                </span>
                <AnimatePresence initial={false}>
                  {!collapsed && (
                    <motion.span key="l" {...label} className="relative truncate font-medium">
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
                <AnimatePresence>
                  {collapsed && tip === item.id && (
                    <motion.span
                      role="tooltip"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.12 }}
                      className="pointer-events-none absolute start-full z-20 ms-3 whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-xs font-medium text-popover-foreground shadow-raised"
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto flex h-10 items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
            {initials(user.name)}
          </span>
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.span key="u" {...label} className="flex min-w-0 flex-col leading-tight">
                <span className="truncate text-xs font-medium">{user.name}</span>
                <span className="truncate text-[11px] text-muted-foreground">{user.email}</span>
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </motion.aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 items-center gap-2 border-b px-2">
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-controls={panelId}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggle}
            className="flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <ToggleIcon className="size-[18px] rtl:-scale-x-100" />
          </button>
          <span className="truncate text-sm font-medium">{items.find((i) => i.id === value)?.label}</span>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden p-4">{children}</div>
      </div>
    </div>
  );
}
