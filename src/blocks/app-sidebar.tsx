// App sidebar: the navigation shell of an admin app. A brand row, a search
// button, grouped links with icons and count badges, collapsible sections
// (Sales opens to Quotes, Invoices, Goods issues…) and a user row with a menu
// at the bottom. The active link's pill glides to whatever you press. The
// toggle (or ⌘B / Ctrl+B) folds the sidebar into an icon rail on a spring;
// in the rail, labels become tooltips on hover and focus. In a narrow
// container the sidebar becomes a drawer that slides in over the page from
// the inline start, with a backdrop. Fully mirrored in RTL.
// Keyboard: links are buttons with aria-current="page"; ArrowUp/Down move
// between them, sections are disclosure buttons with aria-expanded, the user
// menu is a role="menu" with arrows and Escape. The drawer closes on Escape.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Boxes, ChartColumn, ChevronDown, ChevronsUpDown, FilePen, FileText, LayoutDashboard, LogOut, Menu, PanelLeft, Receipt, Search, Settings,
  ShoppingCart, Truck, Undo2, User, Users, Wallet, Warehouse,
} from "lucide-react";

import { cn } from "@/lib/cn";

export type NavLink = { id: string; label: string; icon: ReactNode; badge?: number };
export type NavSection = { id: string; label: string; icon?: ReactNode; items: NavLink[]; collapsible?: boolean };

export type AppSidebarProps = {
  sections?: NavSection[];
  active?: string;
  defaultActive?: string;
  onNavigate?: (id: string) => void;
  defaultCollapsed?: boolean;
  /** inset: a floating card; flush: attached to the page edge. */
  variant?: "inset" | "flush";
  showBadges?: boolean;
  /** Spring overshoot of the fold, 0–100. */
  bounce?: number;
  /** Below this container width (px) the sidebar is a drawer. */
  drawerBreakpoint?: number;
  brand?: string;
  user?: { name: string; email: string };
  /** The page beside the sidebar; defaults to a placeholder for the active link. */
  children?: (active: NavLink | undefined) => ReactNode;
  className?: string;
};

export const SAMPLE_NAV: NavSection[] = [
  { id: "overview", label: "Overview", items: [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard /> },
    { id: "reports", label: "Reports", icon: <ChartColumn /> },
  ] },
  { id: "sales", label: "Sales", icon: <Receipt />, collapsible: true, items: [
    { id: "quotes", label: "Quotes", icon: <FilePen />, badge: 4 },
    { id: "invoices", label: "Invoices", icon: <FileText />, badge: 12 },
    { id: "issues", label: "Goods issues", icon: <Truck /> },
    { id: "returns", label: "Returns", icon: <Undo2 /> },
  ] },
  { id: "inventory", label: "Inventory", icon: <Warehouse />, collapsible: true, items: [
    { id: "products", label: "Products", icon: <Boxes /> },
    { id: "purchases", label: "Purchases", icon: <ShoppingCart />, badge: 2 },
  ] },
  { id: "people", label: "Finance & people", items: [
    { id: "payments", label: "Payments", icon: <Wallet /> },
    { id: "customers", label: "Customers", icon: <Users /> },
  ] },
];

function Placeholder({ link }: { link?: NavLink }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-xl border bg-card p-3 shadow-card">
            <div className="h-2.5 w-1/2 rounded bg-muted" />
            <div className="mt-2.5 h-5 w-3/4 rounded bg-muted/80" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border bg-card p-3 shadow-card">
        <p className="mb-3 text-sm font-medium">{link?.label ?? "Page"}</p>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 border-t py-2.5 first-of-type:border-t-0">
            <div className="size-6 rounded-full bg-muted" />
            <div className="h-2.5 flex-1 rounded bg-muted" style={{ maxWidth: `${70 - i * 12}%` }} />
            <div className="h-2.5 w-12 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AppSidebar({
  sections = SAMPLE_NAV,
  active: controlled,
  defaultActive = "invoices",
  onNavigate,
  defaultCollapsed = false,
  variant = "inset",
  showBadges = true,
  bounce = 15,
  drawerBreakpoint = 640,
  brand = "Keystone Supply",
  user = { name: "Maya Chen", email: "maya@keystone.supply" },
  children,
  className,
}: AppSidebarProps) {
  const [inner, setInner] = useState(defaultActive);
  const active = controlled ?? inner;
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => Object.fromEntries(sections.map((s) => [s.id, true])));
  const [drawer, setDrawer] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [rtl, setRtl] = useState(false);
  const [tip, setTip] = useState<{ label: string; top: number } | null>(null);
  const [userMenu, setUserMenu] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const aside = useRef<HTMLElement>(null);
  const userBtn = useRef<HTMLButtonElement>(null);
  const uid = useId();
  const spring = { type: "spring" as const, stiffness: 380, damping: 36 - bounce * 0.2 };

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      setNarrow(e.contentRect.width < drawerBreakpoint);
      setRtl(getComputedStyle(el).direction === "rtl");
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [drawerBreakpoint]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        if (narrow) setDrawer((d) => !d);
        else setCollapsed((c) => !c);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [narrow]);
  useEffect(() => {
    if (!userMenu) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.(`[data-user-menu="${uid}"]`)) setUserMenu(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [userMenu, uid]);

  const rail = collapsed && !narrow;
  const all = sections.flatMap((s) => s.items);
  const current = all.find((l) => l.id === active);
  const section = sections.find((s) => s.items.some((l) => l.id === active));
  const go = (id: string) => {
    setInner(id);
    onNavigate?.(id);
    setDrawer(false);
  };

  const showTip = (label: string, el: HTMLElement) => {
    if (!rail || !aside.current) return;
    const a = aside.current.getBoundingClientRect(), r = el.getBoundingClientRect();
    setTip({ label, top: r.top - a.top + r.height / 2 });
  };

  const linkKeys = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const els = Array.from(nav.current?.querySelectorAll<HTMLElement>("[data-nav-item]") ?? []);
    const i = els.indexOf(document.activeElement as HTMLElement);
    els[(i + (e.key === "ArrowDown" ? 1 : -1) + els.length) % els.length]?.focus();
    e.preventDefault();
  };

  const item = "relative flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:size-4 [&_svg]:shrink-0";
  const label = (text: string) => (
    <motion.span animate={{ opacity: rail ? 0 : 1 }} transition={{ duration: rail ? 0.08 : 0.2, delay: rail ? 0 : 0.08 }} className="truncate whitespace-nowrap">
      {text}
    </motion.span>
  );

  const sidebar = (
    <motion.aside
      ref={aside}
      aria-label="Sidebar"
      initial={false}
      animate={{ width: narrow ? 264 : rail ? 64 : 248 }}
      transition={spring}
      className={cn(
        "relative z-20 flex h-full shrink-0 flex-col bg-card",
        narrow ? "border-e shadow-raised" : variant === "inset" ? "rounded-2xl border shadow-card" : "border-e",
      )}
    >
      <div className="flex h-14 items-center gap-2.5 overflow-hidden px-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">{brand.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
        {label(brand)}
      </div>
      <div className="px-2 pb-2">
        <button
          type="button"
          aria-label="Search"
          onMouseEnter={(e) => showTip("Search", e.currentTarget)}
          onMouseLeave={() => setTip(null)}
          onFocus={(e) => showTip("Search", e.currentTarget)}
          onBlur={() => setTip(null)}
          className={cn(item, "overflow-hidden border bg-background text-muted-foreground hover:text-foreground", rail && "px-[15px]")}
        >
          <Search />
          {label("Search…")}
          {!rail && <kbd className="ms-auto rounded border bg-muted px-1 font-sans text-[10px]">⌘K</kbd>}
        </button>
      </div>
      <nav ref={nav} aria-label="Main" onKeyDown={linkKeys} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 pb-2">
        {sections.map((s) => {
          const open = rail || !s.collapsible || openSections[s.id];
          return (
            <div key={s.id} className="mt-2 first:mt-0">
              {s.collapsible && !rail ? (
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`${uid}-${s.id}`}
                  onClick={() => setOpenSections((o) => ({ ...o, [s.id]: !o[s.id] }))}
                  className="flex h-8 w-full items-center gap-1 rounded-md px-2.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {s.label}
                  <motion.span animate={{ rotate: open ? 0 : -90 }} transition={spring} className="ms-auto inline-flex rtl:scale-x-[-1]"><ChevronDown className="size-3.5" /></motion.span>
                </button>
              ) : (
                <p className={cn("flex h-8 items-center px-2.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground transition-opacity", rail && "opacity-0")} aria-hidden={rail}>
                  {rail ? <span className="mx-auto h-px w-5 bg-border" /> : s.label}
                </p>
              )}
              <AnimatePresence initial={false}>
                {open && (
                  <motion.ul id={`${uid}-${s.id}`} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="flex flex-col gap-0.5 overflow-hidden">
                    {s.items.map((l) => {
                      const on = l.id === active;
                      return (
                        <li key={l.id}>
                          <button
                            type="button"
                            data-nav-item
                            aria-current={on ? "page" : undefined}
                            aria-label={rail ? `${l.label}${l.badge ? `, ${l.badge}` : ""}` : undefined}
                            onClick={() => go(l.id)}
                            onMouseEnter={(e) => showTip(l.label, e.currentTarget)}
                            onMouseLeave={() => setTip(null)}
                            onFocus={(e) => showTip(l.label, e.currentTarget)}
                            onBlur={() => setTip(null)}
                            className={cn(item, rail && "px-4", on ? "font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
                          >
                            {on && <motion.span layoutId={`${uid}-active`} transition={spring} className="absolute inset-0 rounded-lg bg-accent ring-1 ring-primary/15" />}
                            {on && <motion.span layoutId={`${uid}-bar`} transition={spring} className="absolute inset-y-2 start-0 w-[3px] rounded-e-full bg-primary" />}
                            <span className={cn("relative inline-flex", on && "text-primary")}>{l.icon}</span>
                            <span className="relative min-w-0 flex-1 text-start">{label(l.label)}</span>
                            {showBadges && !!l.badge && (
                              <motion.span
                                initial={false}
                                animate={rail ? { scale: 1, x: 0 } : { scale: 1 }}
                                className={cn(
                                  "relative rounded-full font-medium tabular-nums",
                                  rail ? "absolute end-1 top-1 size-2 bg-primary" : "min-w-5 bg-primary/12 px-1.5 text-center text-[11px] leading-5 text-primary",
                                )}
                              >
                                {!rail && l.badge}
                              </motion.span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>
      <div className="relative border-t p-2" data-user-menu={uid}>
        <button
          ref={userBtn}
          type="button"
          aria-haspopup="menu"
          aria-expanded={userMenu}
          aria-label={`Account: ${user.name}`}
          onClick={() => setUserMenu((o) => !o)}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setUserMenu(true);
            }
          }}
          className={cn(item, "h-11 overflow-hidden px-1.5 hover:bg-muted", rail && "px-2")}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-chart-4/20 text-xs font-semibold text-foreground">{user.name.split(" ").map((w) => w[0]).join("")}</span>
          <motion.span animate={{ opacity: rail ? 0 : 1 }} className="min-w-0 flex-1 text-start">
            <span className="block truncate text-sm font-medium leading-tight">{user.name}</span>
            <span className="block truncate text-xs leading-tight text-muted-foreground">{user.email}</span>
          </motion.span>
          {!rail && <ChevronsUpDown className="text-muted-foreground" />}
        </button>
        <AnimatePresence>
          {userMenu && (
            <motion.div
              role="menu"
              aria-label="Account"
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98, transition: { duration: 0.1 } }}
              transition={{ type: "spring", stiffness: 600, damping: 38 }}
              ref={(el: HTMLDivElement | null) => el?.querySelector<HTMLElement>("[role=menuitem]")?.focus()}
              onKeyDown={(e) => {
                const els = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]"));
                const i = els.indexOf(document.activeElement as HTMLElement);
                if (e.key === "ArrowDown") els[(i + 1) % els.length]?.focus();
                else if (e.key === "ArrowUp") els[(i - 1 + els.length) % els.length]?.focus();
                else if (e.key === "Escape" || e.key === "Tab") {
                  setUserMenu(false);
                  if (e.key === "Escape") userBtn.current?.focus();
                  return;
                } else return;
                e.preventDefault();
              }}
              className={cn("absolute bottom-full z-40 mb-1 w-52 origin-bottom rounded-xl border bg-popover p-1 shadow-raised", rail ? "start-2" : "inset-x-2 w-auto")}
            >
              {[{ l: "Profile", i: <User /> }, { l: "Settings", i: <Settings /> }, { l: "Sign out", i: <LogOut /> }].map((m) => (
                <button key={m.l} type="button" role="menuitem" tabIndex={-1} onClick={() => setUserMenu(false)} className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none hover:bg-muted focus:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground">
                  {m.i}
                  {m.l}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {/* Rail tooltips. */}
      <AnimatePresence>
        {rail && tip && (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0, top: tip.top }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="pointer-events-none absolute start-[calc(100%+8px)] z-50 -translate-y-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background shadow-raised"
          >
            {tip.label}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.aside>
  );

  return (
    <div ref={root} className={cn("relative flex h-full min-h-[22rem] w-full overflow-hidden rounded-2xl border bg-background", variant === "inset" && !narrow && "gap-2 p-2", className)}>
      {narrow ? (
        <AnimatePresence>
          {drawer && (
            <>
              <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} className="absolute inset-0 z-10 bg-[color-mix(in_oklab,var(--foreground)_25%,transparent)]" />
              <motion.div
                className="absolute inset-y-0 start-0 z-20"
                initial={{ x: rtl ? "105%" : "-105%" }}
                animate={{ x: 0 }}
                exit={{ x: rtl ? "105%" : "-105%" }}
                transition={spring}
                onKeyDown={(e) => e.key === "Escape" && setDrawer(false)}
              >
                {sidebar}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      ) : (
        sidebar
      )}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 px-3">
          <button
            type="button"
            aria-label={narrow ? "Open navigation" : collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={narrow ? drawer : !collapsed}
            title="Toggle sidebar (⌘B)"
            onClick={() => (narrow ? setDrawer(true) : setCollapsed((c) => !c))}
            className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {narrow ? <Menu className="size-4" /> : <PanelLeft className="size-4 rtl:-scale-x-100" />}
          </button>
          <span className="h-4 w-px bg-border" />
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
            {section && <span className="truncate text-muted-foreground">{section.label}</span>}
            {section && <span className="text-muted-foreground/60">/</span>}
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={active} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="truncate font-medium">
                {current?.label}
              </motion.span>
            </AnimatePresence>
          </nav>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={active} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
              {children ? children(current) : <Placeholder link={current} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
