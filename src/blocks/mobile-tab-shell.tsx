// Mobile tab shell: a phone-sized app frame with a bottom tab bar. Tabs show
// icons with labels and a sliding highlight pill; one tab can carry a badge
// that pops in; the centre button is a raised action that opens a bottom sheet
// of quick actions. Switching tabs slides the page the way you moved (to a tab
// on the right the page comes in from the right, mirrored in RTL), tapping the
// active tab scrolls its page back to the top, and each page keeps its own
// scroll position while you are away.
//
// The frame is drawn with a notch, a status bar and a home indicator so it reads
// as a device in a gallery; set `frame={false}` to get just the shell.
//
// Accessibility: the bar is a role="tablist"; each page is a tabpanel; the
// centre action is a real button with a label and the sheet is a dialog that
// closes on Escape, the scrim, or choosing an action.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Camera, FileText, House, Inbox, Plus, ScanBarcode, ShoppingCart, User, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type ShellTab = { id: string; label: string; icon: LucideIcon; badge?: number; page: ReactNode };
export type ShellAction = { id: string; label: string; icon: LucideIcon };

export type MobileTabShellProps = {
  tabs?: ShellTab[];
  defaultTab?: string;
  onTabChange?: (id: string) => void;
  /** Quick actions behind the centre button. Pass an empty array to hide it. */
  actions?: ShellAction[];
  onAction?: (id: string) => void;
  /** Where the centre action sits in the tab order (index to insert before). */
  centreIndex?: number;
  /** Phone width in px. */
  width?: number;
  /** Phone height in px. */
  height?: number;
  /** Draw the device frame. */
  frame?: boolean;
  className?: string;
};

export const DEFAULT_ACTIONS: ShellAction[] = [
  { id: "order", label: "New order", icon: ShoppingCart },
  { id: "scan", label: "Scan a barcode", icon: ScanBarcode },
  { id: "photo", label: "Add a photo", icon: Camera },
  { id: "note", label: "Write a note", icon: FileText },
];

export const DEFAULT_TABS: ShellTab[] = [
  { id: "home", label: "Home", icon: House, page: <DemoPage title="Good morning" lines={["12 orders to pick", "3 deliveries today", "2 invoices overdue"]} /> },
  { id: "orders", label: "Orders", icon: ShoppingCart, page: <DemoPage title="Orders" lines={["#4821 Westbrook Builders", "#4820 Harbor Lofts", "#4819 Linden Street", "#4818 Northline Metals", "#4817 Cole & Sons", "#4816 Park Drywall", "#4815 Metro Interiors"]} /> },
  { id: "inbox", label: "Inbox", icon: Inbox, badge: 4, page: <DemoPage title="Inbox" lines={["Maya: truck is at the dock", "Jonas: quote approved", "System: low stock, 12.5 mm board", "Priya: can we hold the price?"]} /> },
  { id: "me", label: "Profile", icon: User, page: <DemoPage title="Profile" lines={["Account", "Notifications", "Appearance", "Sign out"]} /> },
];

function DemoPage({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="space-y-2 p-4">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {lines.map((l) => (
        <div key={l} className="flex items-center gap-3 rounded-xl border bg-card p-3 shadow-card">
          <span className="size-8 shrink-0 rounded-full bg-accent" />
          <span className="min-w-0 truncate text-sm">{l}</span>
        </div>
      ))}
    </div>
  );
}

export function MobileTabShell({ tabs = DEFAULT_TABS, defaultTab, onTabChange, actions = DEFAULT_ACTIONS, onAction, centreIndex, width = 300, height = 560, frame = true, className }: MobileTabShellProps) {
  const [tab, setTab] = useState(defaultTab ?? tabs[0]?.id);
  const [dir, setDir] = useState(1);
  const [sheet, setSheet] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const scrollers = useRef(new Map<string, HTMLElement>());
  const scrollTops = useRef(new Map<string, number>());
  const sheetRef = useRef<HTMLDivElement>(null);
  const idx = tabs.findIndex((t) => t.id === tab);
  const current = tabs[idx] ?? tabs[0];
  const mid = centreIndex ?? Math.floor(tabs.length / 2);

  useEffect(() => {
    if (sheet) sheetRef.current?.querySelector<HTMLElement>("button")?.focus();
  }, [sheet]);
  useEffect(() => {
    const el = scrollers.current.get(current.id);
    if (el) el.scrollTop = scrollTops.current.get(current.id) ?? 0;
  }, [current.id]);

  const select = (id: string) => {
    if (id === tab) {
      scrollers.current.get(id)?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    scrollTops.current.set(tab, scrollers.current.get(tab)?.scrollTop ?? 0);
    const rtl = scrollers.current.get(tab) ? getComputedStyle(scrollers.current.get(tab)!).direction === "rtl" : false;
    const step = tabs.findIndex((t) => t.id === id) > idx ? 1 : -1;
    setDir(rtl ? -step : step);
    setTab(id);
    onTabChange?.(id);
  };

  const renderTab = (t: ShellTab) => {
    const on = t.id === current.id;
    return (
      <button
        key={t.id}
        type="button"
        role="tab"
        id={`tab-${t.id}`}
        aria-selected={on}
        aria-controls="tab-panel"
        aria-label={t.badge ? `${t.label}, ${t.badge} new` : t.label}
        onClick={() => select(t.id)}
        className="group relative flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {on && <motion.span layoutId="tab-pill" className="absolute inset-x-2 inset-y-1.5 rounded-2xl bg-primary/12" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
        <motion.span className={cn("relative", on ? "text-primary" : "text-muted-foreground")} animate={{ scale: on ? 1.08 : 1, y: on ? -1 : 0 }} whileTap={{ scale: 0.85 }} transition={{ type: "spring", stiffness: 600, damping: 22 }}>
          <t.icon className="size-[22px]" strokeWidth={on ? 2.4 : 2} aria-hidden />
          <AnimatePresence>
            {t.badge ? (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 600, damping: 20 }} className="absolute -end-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold tabular-nums text-primary-foreground ring-2 ring-card">
                {t.badge}
              </motion.span>
            ) : null}
          </AnimatePresence>
        </motion.span>
        <span className={cn("relative text-[10px] font-medium leading-none", on ? "text-primary" : "text-muted-foreground")}>{t.label}</span>
      </button>
    );
  };

  const centre = actions.length > 0 && (
    <div key="centre" className="relative flex w-16 shrink-0 justify-center">
      <motion.button
        type="button"
        aria-label="Quick actions"
        aria-haspopup="dialog"
        aria-expanded={sheet}
        onClick={() => setSheet(true)}
        whileTap={{ scale: 0.88 }}
        animate={{ rotate: sheet ? 45 : 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 26 }}
        className="absolute -top-6 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-raised ring-4 ring-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <Plus className="size-6" strokeWidth={2.6} />
      </motion.button>
    </div>
  );

  const bar = tabs.flatMap((t, i) => (i === mid && centre ? [centre, renderTab(t)] : [renderTab(t)]));
  if (centre && mid >= tabs.length) bar.push(centre);

  const screen = (
    <div className="relative flex size-full flex-col overflow-hidden bg-background" style={{ borderRadius: frame ? 34 : 0 }}>
      {frame && (
        <div className="relative z-10 flex h-9 shrink-0 items-end justify-between px-6 pb-1 text-[11px] font-semibold tabular-nums">
          <span>9:41</span>
          <span className="absolute inset-x-0 top-1.5 mx-auto h-5 w-20 rounded-full bg-foreground" aria-hidden />
          <span className="flex items-center gap-1" aria-hidden>
            <span className="h-2 w-3 rounded-[2px] bg-foreground" />
            <span className="h-2.5 w-5 rounded-[3px] border border-foreground p-px"><span className="block size-full rounded-[1px] bg-foreground" /></span>
          </span>
        </div>
      )}

      <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${current.id}`} className="relative min-h-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={current.id}
            custom={dir}
            variants={{ enter: (d: number) => ({ x: `${d * 28}%`, opacity: 0 }), center: { x: 0, opacity: 1 }, exit: (d: number) => ({ x: `${d * -28}%`, opacity: 0 }) }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
            ref={(el: HTMLDivElement | null) => {
              if (el) scrollers.current.set(current.id, el);
            }}
            className="absolute inset-0 overflow-y-auto overscroll-contain pb-6"
          >
            {current.page}
          </motion.div>
        </AnimatePresence>
      </div>

      <div role="tablist" aria-label="Sections" className="relative z-10 flex shrink-0 items-center border-t bg-card/95 px-2 pb-5 pt-1.5 backdrop-blur">
        {bar}
        {frame && <span aria-hidden className="absolute inset-x-0 bottom-1.5 mx-auto h-1 w-24 rounded-full bg-foreground/80" />}
      </div>

      <AnimatePresence>
        {sheet && (
          <motion.div
            className="absolute inset-0 z-20 flex items-end bg-black/35"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onPointerDown={(e) => e.target === e.currentTarget && setSheet(false)}
            onKeyDown={(e) => e.key === "Escape" && setSheet(false)}
          >
            <motion.div
              ref={sheetRef}
              role="dialog"
              aria-modal="true"
              aria-label="Quick actions"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 38 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, i) => (i.offset.y > 80 || i.velocity.y > 500) && setSheet(false)}
              className="w-full rounded-t-3xl bg-popover p-4 pb-8 shadow-raised"
            >
              <span className="mx-auto mb-3 block h-1 w-9 rounded-full bg-muted-foreground/30" aria-hidden />
              <ul className="grid grid-cols-2 gap-2">
                {actions.map((a, i) => (
                  <motion.li key={a.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.04, type: "spring", stiffness: 450, damping: 30 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setSheet(false);
                        setPicked(a.label);
                        onAction?.(a.id);
                      }}
                      className="flex h-20 w-full flex-col items-center justify-center gap-1.5 rounded-2xl bg-muted text-xs font-medium transition-[transform,background-color] hover:bg-accent active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <a.icon className="size-5 text-primary" aria-hidden />
                      {a.label}
                    </button>
                  </motion.li>
                ))}
              </ul>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {picked && !sheet && (
          <motion.p
            key={picked}
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            onAnimationComplete={() => window.setTimeout(() => setPicked(null), 1200)}
            className="absolute inset-x-6 bottom-24 z-10 rounded-full bg-foreground px-4 py-2 text-center text-xs font-medium text-background shadow-raised"
          >
            {picked}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );

  return frame ? (
    <div className={cn("rounded-[42px] border-[7px] border-foreground/90 bg-foreground/90 shadow-raised", className)} style={{ width, height }}>
      {screen}
    </div>
  ) : (
    <div className={cn("overflow-hidden rounded-2xl border", className)} style={{ width, height }}>
      {screen}
    </div>
  );
}
