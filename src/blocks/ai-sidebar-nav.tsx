// AI sidebar nav: a collapsible navigation rail. A single highlight element
// (shared layoutId) glides to whichever row you hover or focus and rests on the
// current page when the pointer leaves. Groups open and close with an animated
// height; the whole bar collapses to an icon-only rail where each item gets a
// tooltip. Keyboard: Up/Down/Home/End move between rows, Right/Left open and
// close a group, Enter activates. In RTL the rail sits at the inline start.

import { useRef, useState, type ReactNode } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Bot, ChevronDown, FolderKanban, Inbox, LayoutDashboard, PanelLeftClose, PanelLeftOpen, Plug, Settings, Sparkles, Workflow } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type NavLeaf = { id: string; label: string; badge?: string };
export type NavItem = { id: string; label: string; icon: ReactNode; badge?: string; children?: NavLeaf[] };

export const SAMPLE_NAV: NavItem[] = [
  { id: "overview", label: "Overview", icon: <LayoutDashboard className="size-4" /> },
  { id: "inbox", label: "Inbox", icon: <Inbox className="size-4" />, badge: "4" },
  {
    id: "agents",
    label: "Agents",
    icon: <Bot className="size-4" />,
    children: [{ id: "agents-all", label: "All agents" }, { id: "agents-runs", label: "Runs", badge: "2" }, { id: "agents-templates", label: "Templates" }],
  },
  { id: "flows", label: "Workflows", icon: <Workflow className="size-4" /> },
  {
    id: "projects",
    label: "Projects",
    icon: <FolderKanban className="size-4" />,
    children: [{ id: "p-onboarding", label: "Onboarding" }, { id: "p-billing", label: "Billing clean-up" }],
  },
  { id: "connect", label: "Integrations", icon: <Plug className="size-4" /> },
  { id: "settings", label: "Settings", icon: <Settings className="size-4" /> },
];

export type AiSidebarNavProps = {
  items?: NavItem[];
  defaultCollapsed?: boolean;
  /** Width when expanded, in px. */
  width?: number;
  /** Highlight spring stiffness. */
  stiffness?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiSidebarNav({ items = SAMPLE_NAV, defaultCollapsed = false, width = 224, stiffness = 520, corner = 16, sound = true, className }: AiSidebarNavProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [open, setOpen] = useState<Set<string>>(new Set(["agents"]));
  const [current, setCurrent] = useState("overview");
  const [hot, setHot] = useState<string | null>(null);
  const nav = useRef<HTMLElement>(null);
  const play = (n: Parameters<typeof playSound>[0]) => sound && playSound(n);
  const spring = { type: "spring" as const, stiffness, damping: 38 };
  const target = hot ?? current;

  const toggleGroup = (id: string, force?: boolean) => {
    setOpen((s) => {
      const on = force ?? !s.has(id);
      if (on === s.has(id)) return s;
      play(on ? "open" : "close");
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const rows = [...(nav.current?.querySelectorAll<HTMLButtonElement>("button[data-row]") ?? [])];
    const i = rows.indexOf(document.activeElement as HTMLButtonElement);
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const expand = rtl ? "ArrowLeft" : "ArrowRight";
    const fold = rtl ? "ArrowRight" : "ArrowLeft";
    const id = (document.activeElement as HTMLElement | null)?.dataset.row;
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const next = e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : (i + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length;
      rows[next]?.focus();
    } else if (id && (e.key === expand || e.key === fold) && items.some((x) => x.id === id && x.children)) {
      e.preventDefault();
      toggleGroup(id, e.key === expand);
    }
  };

  const row = (id: string, label: string, icon: ReactNode | null, badge: string | undefined, kind: "leaf" | "group", isOpen = false) => {
    const active = current === id || (kind === "group" && !isOpen && items.find((x) => x.id === id)?.children?.some((c) => c.id === current));
    return (
      <button
        type="button"
        data-row={id}
        aria-current={current === id ? "page" : undefined}
        aria-expanded={kind === "group" ? isOpen : undefined}
        aria-label={collapsed ? label : undefined}
        onPointerEnter={() => setHot(id)}
        onFocus={() => setHot(id)}
        onClick={() => {
          if (kind === "group" && !collapsed) toggleGroup(id);
          else {
            play("click");
            setCurrent(id);
          }
        }}
        className={cn(
          "group relative flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-start text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          active || current === id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {target === id && <motion.span layoutId="nav-highlight" transition={spring} className={cn("absolute inset-0 rounded-xl", hot ? "bg-muted" : "bg-accent")} />}
        {current === id && <span className="absolute inset-y-2.5 start-0 w-0.5 rounded-full bg-primary" />}
        <span className="relative shrink-0">{icon ?? <span className="block size-4" />}</span>
        {!collapsed && (
          <>
            <span className="relative min-w-0 flex-1 truncate">{label}</span>
            {badge && <span className="relative rounded-full bg-primary/12 px-1.5 text-[11px] tabular-nums text-primary">{badge}</span>}
            {kind === "group" && <ChevronDown className={cn("relative size-3.5 transition-transform", isOpen && "rotate-180")} />}
          </>
        )}
        {collapsed && (
          <span
            role="tooltip"
            className="pointer-events-none absolute start-full z-20 ms-3 whitespace-nowrap rounded-lg border bg-popover px-2 py-1 text-xs text-popover-foreground opacity-0 shadow-raised transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            {label}
          </span>
        )}
      </button>
    );
  };

  return (
    <motion.div
      animate={{ width: collapsed ? 64 : width }}
      initial={false}
      transition={{ type: "spring", stiffness: 380, damping: 36 }}
      style={{ borderRadius: corner }}
      className={cn("relative border bg-card p-2 shadow-card", className)}
    >
      <div className={cn("mb-1 flex items-center gap-2 px-1", collapsed ? "justify-center" : "justify-between")}>
        {!collapsed && (
          <span className="flex items-center gap-2 ps-2 text-sm font-semibold">
            <Sparkles className="size-4 text-primary" /> Atlas
          </span>
        )}
        <button
          type="button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => {
            play(collapsed ? "open" : "close");
            setCollapsed((c) => !c);
          }}
          className="flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {collapsed ? <PanelLeftOpen className="size-4 rtl:-scale-x-100" /> : <PanelLeftClose className="size-4 rtl:-scale-x-100" />}
        </button>
      </div>
      <LayoutGroup id="ai-sidebar">
        <nav ref={nav} aria-label="Main" onKeyDown={onKeyDown} onPointerLeave={() => setHot(null)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHot(null)} className="flex flex-col gap-0.5">
          {items.map((it) => {
            const isOpen = open.has(it.id) && !collapsed;
            return (
              <div key={it.id}>
                {row(it.id, it.label, it.icon, it.badge, it.children ? "group" : "leaf", isOpen)}
                <AnimatePresence initial={false}>
                  {it.children && isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 420, damping: 40 }}
                      className="overflow-hidden"
                    >
                      <div className="ms-[1.15rem] border-s ps-1.5 pt-0.5">{it.children.map((c) => <div key={c.id}>{row(c.id, c.label, null, c.badge, "leaf")}</div>)}</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>
      </LayoutGroup>
    </motion.div>
  );
}
