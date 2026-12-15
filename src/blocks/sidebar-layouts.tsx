// Sidebar layouts: one app shell, six ways to lay out its navigation, switchable
// live. Classic (full sidebar with group labels), Icon rail (icons with
// tooltips), Rail + panel (an icon rail of sections with a second column listing
// the chosen section's pages), Top bar (sections as menus under the header),
// Floating (an inset, rounded sidebar card) and Compact (narrow, icon over small
// label). The navigation data and the active page are shared, so switching
// layout keeps your place; the new navigation fades and settles in, and the
// active marker slides between items with a shared-layout spring.
//
// Accessibility: every layout is a <nav> with a label; items are buttons with
// aria-current="page"; icon-only items get tooltips on hover AND focus plus an
// aria-label; menus in the top bar open on click, close with Escape or an outside
// press, and support Arrow keys. The switcher is a radio group.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Boxes, ChartColumn, ChevronDown, FileText, LayoutDashboard, LayoutPanelLeft, Minimize2, PanelLeft, PanelLeftClose, PanelTop, Columns2, Receipt, Settings, Truck, Users, Wallet, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type NavItem = { id: string; label: string; icon: LucideIcon; badge?: number };
export type NavGroup = { id: string; label: string; icon: LucideIcon; items: NavItem[] };
export type NavLayout = "classic" | "rail" | "rail-panel" | "top" | "floating" | "compact";

export type SidebarLayoutsProps = {
  groups?: NavGroup[];
  layout?: NavLayout;
  defaultLayout?: NavLayout;
  onLayoutChange?: (layout: NavLayout) => void;
  active?: string;
  defaultActive?: string;
  onNavigate?: (id: string) => void;
  /** Show the layout switcher above the shell. */
  showSwitcher?: boolean;
  /** Shell height in px. */
  height?: number;
  brand?: string;
  className?: string;
};

export const DEFAULT_GROUPS: NavGroup[] = [
  { id: "home", label: "Overview", icon: LayoutDashboard, items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  {
    id: "sales",
    label: "Sales",
    icon: FileText,
    items: [
      { id: "proformas", label: "Proformas", icon: FileText },
      { id: "invoices", label: "Invoices", icon: Receipt, badge: 3 },
      { id: "customers", label: "Customers", icon: Users },
    ],
  },
  {
    id: "warehouse",
    label: "Warehouse",
    icon: Boxes,
    items: [
      { id: "stock", label: "Stock", icon: Boxes },
      { id: "issues", label: "Goods issues", icon: Truck },
    ],
  },
  {
    id: "finance",
    label: "Finance",
    icon: Wallet,
    items: [
      { id: "payments", label: "Payments", icon: Wallet },
      { id: "reports", label: "Reports", icon: ChartColumn },
    ],
  },
  { id: "settings", label: "Settings", icon: Settings, items: [{ id: "settings", label: "Settings", icon: Settings }] },
];

const LAYOUTS: { id: NavLayout; label: string; icon: LucideIcon }[] = [
  { id: "classic", label: "Classic", icon: PanelLeft },
  { id: "rail", label: "Icon rail", icon: PanelLeftClose },
  { id: "rail-panel", label: "Rail and panel", icon: Columns2 },
  { id: "top", label: "Top bar", icon: PanelTop },
  { id: "floating", label: "Floating", icon: LayoutPanelLeft },
  { id: "compact", label: "Compact", icon: Minimize2 },
];

const focusRing = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

type NavProps = { groups: NavGroup[]; active: string; go: (id: string) => void };

function Marker({ id }: { id: string }) {
  return <motion.span layoutId={`marker-${id}`} className="absolute inset-0 rounded-lg bg-primary/12" transition={{ type: "spring", stiffness: 500, damping: 38 }} />;
}

function Tip({ children }: { children: string }) {
  return (
    <span role="tooltip" className="pointer-events-none absolute start-full top-1/2 z-30 ms-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 shadow-raised transition-opacity duration-100 group-focus-within/tip:opacity-100 group-hover/tip:opacity-100">
      {children}
    </span>
  );
}

function ClassicNav({ groups, active, go, floating }: NavProps & { floating?: boolean }) {
  return (
    <nav aria-label="Main" className={cn("flex w-48 shrink-0 flex-col gap-3 overflow-y-auto p-2", floating ? "m-2 rounded-2xl border bg-card shadow-raised" : "border-e bg-card")}>
      {groups.map((g) => (
        <div key={g.id}>
          {g.items.length > 1 && <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{g.label}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => (
              <li key={it.id}>
                <button type="button" aria-current={active === it.id ? "page" : undefined} onClick={() => go(it.id)} className={cn("relative flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors hover:bg-muted", focusRing, active === it.id ? "font-semibold text-primary" : "text-foreground/80")}>
                  {active === it.id && <Marker id="classic" />}
                  <it.icon className="relative size-[18px] shrink-0" aria-hidden />
                  <span className="relative min-w-0 flex-1 truncate text-start">{it.label}</span>
                  {it.badge && <span className="relative rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">{it.badge}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function RailNav({ groups, active, go, sections }: NavProps & { sections?: boolean }) {
  // In "sections" mode each group is one rail button (its first item), otherwise every page is.
  const entries = sections ? groups.map((g) => ({ id: g.id, label: g.label, icon: g.icon, target: g.items[0].id, on: g.items.some((i) => i.id === active) })) : groups.flatMap((g) => g.items.map((i) => ({ id: i.id, label: i.label, icon: i.icon, target: i.id, on: active === i.id })));
  return (
    <nav aria-label="Main" className="flex w-14 shrink-0 flex-col items-center gap-1 border-e bg-card py-2">
      {entries.map((e) => (
        <div key={e.id} className="group/tip relative">
          <button type="button" aria-label={e.label} aria-current={e.on ? "page" : undefined} onClick={() => go(e.target)} className={cn("relative flex size-11 items-center justify-center rounded-xl transition-colors hover:bg-muted", focusRing, e.on ? "text-primary" : "text-muted-foreground")}>
            {e.on && <Marker id={sections ? "rail-s" : "rail"} />}
            <e.icon className="relative size-5" aria-hidden />
          </button>
          <Tip>{e.label}</Tip>
        </div>
      ))}
    </nav>
  );
}

function PanelNav({ groups, active, go }: NavProps) {
  const group = groups.find((g) => g.items.some((i) => i.id === active)) ?? groups[0];
  return (
    <>
      <RailNav groups={groups} active={active} go={go} sections />
      <motion.nav key={group.id} aria-label={group.label} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 500, damping: 36 }} className="flex w-40 shrink-0 flex-col gap-0.5 border-e bg-muted/40 p-2 rtl:[--tw-x:10px]">
        <p className="px-2.5 py-1.5 text-sm font-semibold">{group.label}</p>
        {group.items.map((it) => (
          <button key={it.id} type="button" aria-current={active === it.id ? "page" : undefined} onClick={() => go(it.id)} className={cn("relative flex h-9 items-center gap-2 rounded-lg px-2.5 text-[13px] transition-colors hover:bg-card", focusRing, active === it.id ? "font-semibold text-primary" : "text-foreground/80")}>
            {active === it.id && <Marker id="panel" />}
            <it.icon className="relative size-4 shrink-0" aria-hidden />
            <span className="relative truncate">{it.label}</span>
          </button>
        ))}
      </motion.nav>
    </>
  );
}

function CompactNav({ groups, active, go }: NavProps) {
  return (
    <nav aria-label="Main" className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1 overflow-y-auto border-e bg-card py-2">
      {groups.flatMap((g) => g.items).map((it) => (
        <button key={it.id} type="button" aria-current={active === it.id ? "page" : undefined} onClick={() => go(it.id)} className={cn("relative flex h-14 w-16 flex-col items-center justify-center gap-0.5 rounded-xl transition-colors hover:bg-muted", focusRing, active === it.id ? "text-primary" : "text-muted-foreground")}>
          {active === it.id && <Marker id="compact" />}
          <it.icon className="relative size-5" aria-hidden />
          <span className="relative max-w-full truncate px-1 text-[10px] font-medium leading-none">{it.label}</span>
        </button>
      ))}
    </nav>
  );
}

function TopNav({ groups, active, go }: NavProps) {
  const [open, setOpen] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);
  return (
    <nav ref={root} aria-label="Main" className="relative z-20 flex shrink-0 items-center gap-1 border-b bg-card px-2 py-1.5" onKeyDown={(e) => e.key === "Escape" && setOpen(null)}>
      {groups.map((g) => {
        const on = g.items.some((i) => i.id === active);
        const single = g.items.length === 1;
        return (
          <div key={g.id} className="relative">
            <button
              type="button"
              aria-haspopup={single ? undefined : "menu"}
              aria-expanded={single ? undefined : open === g.id}
              aria-current={on ? "page" : undefined}
              onClick={() => (single ? (go(g.items[0].id), setOpen(null)) : setOpen(open === g.id ? null : g.id))}
              className={cn("relative flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm transition-colors hover:bg-muted", focusRing, on ? "font-semibold text-primary" : "text-foreground/80")}
            >
              {on && <Marker id="top" />}
              <g.icon className="relative size-4" aria-hidden />
              <span className="relative">{g.label}</span>
              {!single && <ChevronDown className={cn("relative size-3.5 opacity-60 transition-transform", open === g.id && "rotate-180")} aria-hidden />}
            </button>
            <AnimatePresence>
              {open === g.id && !single && (
                <motion.div role="menu" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }} transition={{ type: "spring", stiffness: 520, damping: 34 }} style={{ transformOrigin: "top" }} className="absolute start-0 top-full z-30 mt-1 w-44 rounded-xl border bg-popover p-1 shadow-raised"
                  onKeyDown={(e) => {
                    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
                    const i = items.indexOf(document.activeElement as HTMLElement);
                    if (e.key === "ArrowDown") (e.preventDefault(), items[(i + 1) % items.length]?.focus());
                    if (e.key === "ArrowUp") (e.preventDefault(), items[(i - 1 + items.length) % items.length]?.focus());
                  }}
                >
                  {g.items.map((it, k) => (
                    <button key={it.id} role="menuitem" type="button" autoFocus={k === 0} onClick={() => (go(it.id), setOpen(null))} className={cn("flex h-9 w-full items-center gap-2 rounded-lg px-2 text-[13px] hover:bg-muted focus-visible:bg-muted focus-visible:outline-none", active === it.id && "font-semibold text-primary")}>
                      <it.icon className="size-4" aria-hidden />
                      {it.label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </nav>
  );
}

function Page({ groups, active }: { groups: NavGroup[]; active: string }) {
  const group = groups.find((g) => g.items.some((i) => i.id === active));
  const item = group?.items.find((i) => i.id === active);
  return (
    <main className="min-w-0 flex-1 overflow-y-auto p-4">
      <p className="text-xs text-muted-foreground">{group?.label}</p>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={active} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <h2 className="text-lg font-semibold">{item?.label}</h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[["Open", "24"], ["This week", "$18.4k"], ["Overdue", "3"]].map(([k, v]) => (
              <div key={k} className="rounded-xl border bg-card p-2.5 shadow-card">
                <p className="text-[11px] text-muted-foreground">{k}</p>
                <p className="text-base font-semibold tabular-nums">{v}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 space-y-1.5 rounded-xl border bg-card p-2.5 shadow-card">
            {[78, 62, 90, 54].map((w, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="size-6 rounded-full bg-muted" />
                <span className="h-2.5 rounded-full bg-muted" style={{ width: `${w}%` }} />
              </div>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </main>
  );
}

export function SidebarLayouts({ groups = DEFAULT_GROUPS, layout: controlled, defaultLayout = "classic", onLayoutChange, active: controlledActive, defaultActive = "invoices", onNavigate, showSwitcher = true, height = 340, brand = "Roya", className }: SidebarLayoutsProps) {
  const [inner, setInner] = useState(defaultLayout);
  const layout = controlled ?? inner;
  const [innerActive, setInnerActive] = useState(defaultActive);
  const active = controlledActive ?? innerActive;
  const go = (id: string) => {
    setInnerActive(id);
    onNavigate?.(id);
  };
  const setLayout = (l: NavLayout) => {
    setInner(l);
    onLayoutChange?.(l);
  };
  const radios = useRef<(HTMLButtonElement | null)[]>([]);

  const nav = { groups, active, go };
  const isTop = layout === "top";

  return (
    <div className={cn("flex w-full flex-col gap-2", className)}>
      {showSwitcher && (
        <div role="radiogroup" aria-label="Navigation layout" className="flex flex-wrap gap-1 self-start rounded-xl bg-muted p-1">
          {LAYOUTS.map((l, i) => (
            <button
              key={l.id}
              ref={(el) => {
                radios.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={layout === l.id}
              tabIndex={layout === l.id ? 0 : -1}
              onClick={() => setLayout(l.id)}
              onKeyDown={(e) => {
                const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                const n = (i + d + LAYOUTS.length) % LAYOUTS.length;
                setLayout(LAYOUTS[n].id);
                radios.current[n]?.focus();
              }}
              className={cn("relative flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors", focusRing, layout === l.id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {layout === l.id && <motion.span layoutId="layout-switch" className="absolute inset-0 rounded-lg bg-card shadow-card" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
              <l.icon className="relative size-3.5" aria-hidden />
              <span className="relative max-sm:sr-only">{l.label}</span>
            </button>
          ))}
        </div>
      )}

      <div className={cn("overflow-hidden rounded-2xl border shadow-card", layout === "floating" ? "bg-muted" : "bg-background")} style={{ height }}>
        <LayoutGroup id="shell">
          <motion.div key={layout} className={cn("flex size-full", isTop ? "flex-col" : "flex-row")} initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 34 }}>
              {isTop && (
                <header className="flex h-12 shrink-0 items-center gap-2 border-b bg-card px-3">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">{brand[0]}</span>
                  <span className="text-sm font-semibold">{brand}</span>
                </header>
              )}
              {isTop && <TopNav {...nav} />}
              {layout === "classic" && <ClassicNav {...nav} />}
              {layout === "floating" && <ClassicNav {...nav} floating />}
              {layout === "rail" && <RailNav {...nav} />}
              {layout === "rail-panel" && <PanelNav {...nav} />}
              {layout === "compact" && <CompactNav {...nav} />}
              <Page groups={groups} active={active} />
          </motion.div>
        </LayoutGroup>
      </div>
    </div>
  );
}
