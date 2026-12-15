// Warehouse operations screen: a live board of deliveries (Queued, Loading, In transit,
// Delivered), a stock-movement feed that keeps ticking, and an alerts list you can acknowledge.
//
// Press is the main gesture: tap a delivery's action button to move it one column along (cards
// glide between columns with shared layout animation, with an Undo toast), pause and resume the
// live feed, acknowledge alerts. On a phone the board shows one column at a time under a
// segmented control and a bottom bar switches Board / Feed / Alerts; tablet and desktop show
// everything at once (container queries @3xl and @5xl, no viewport units).
// Accessibility: header / nav / main landmarks, toast and feed are polite live regions, every
// control is a real button with a label, reduced motion removes the glides.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import {
  ArrowRightLeft,
  BellRing,
  Boxes,
  Check,
  ChevronRight,
  Clock,
  Forklift,
  LayoutDashboard,
  PackageCheck,
  Pause,
  Play,
  RefreshCw,
  Truck,
  TriangleExclamationPoint,
  Undo2,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenDashboardOpsProps = {
  /** Milliseconds between new feed events. */
  feedSpeed?: number;
  /** Start with the live feed paused. */
  paused?: boolean;
  className?: string;
};

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;

type Delivery = { id: string; customer: string; site: string; items: string; truck: string; eta: string; rush?: boolean; col: number };
const COLUMNS: { name: string; action: string; dot: string; icon: LucideIcon }[] = [
  { name: "Queued", action: "Start loading", dot: "bg-muted-foreground/60", icon: Clock },
  { name: "Loading", action: "Dispatch", dot: "bg-warning", icon: Forklift },
  { name: "In transit", action: "Mark delivered", dot: "bg-primary", icon: Truck },
  { name: "Delivered", action: "Delivered", dot: "bg-success", icon: PackageCheck },
];
const INITIAL: Delivery[] = [
  { id: "DL-5524", customer: "Harbor Construction", site: "Pier 9 fit-out", items: "48 gypsum boards, 12 stud bundles", truck: "TR-221", eta: "11:30", rush: true, col: 0 },
  { id: "DL-5525", customer: "Brightside Interiors", site: "Elm St. office", items: "36 ceiling tile boxes", truck: "TR-114", eta: "12:15", col: 0 },
  { id: "DL-5526", customer: "Metro Fitout Co.", site: "Union Square retail", items: "20 insulation rolls, 8 pails compound", truck: "TR-307", eta: "13:00", col: 0 },
  { id: "DL-5521", customer: "Okafor & Sons Builders", site: "Maple Court block B", items: "64 gypsum boards", truck: "TR-102", eta: "10:45", rush: true, col: 1 },
  { id: "DL-5522", customer: "Lindqvist Renovations", site: "Birch Lane 14", items: "18 track bundles, screws", truck: "TR-118", eta: "11:10", col: 1 },
  { id: "DL-5517", customer: "Cedar Park Developers", site: "Cedar Park phase 2", items: "120 gypsum boards", truck: "TR-205", eta: "10:20", col: 2 },
  { id: "DL-5518", customer: "Alder Street Homes", site: "Alder St. lot 6", items: "40 insulation rolls", truck: "TR-109", eta: "10:35", col: 2 },
  { id: "DL-5510", customer: "Harbor Construction", site: "Pier 9 fit-out", items: "30 stud bundles", truck: "TR-221", eta: "08:50", col: 3 },
  { id: "DL-5511", customer: "Brightside Interiors", site: "Elm St. office", items: "24 ceiling tile boxes", truck: "TR-114", eta: "09:20", col: 3 },
];

type FeedKind = "in" | "out" | "move" | "adjust";
const KIND: Record<FeedKind, { label: string; icon: LucideIcon; tone: string }> = {
  in: { label: "Received", icon: PackageCheck, tone: "bg-success/12 text-success" },
  out: { label: "Picked", icon: Truck, tone: "bg-primary/12 text-primary" },
  move: { label: "Moved", icon: ArrowRightLeft, tone: "bg-accent text-accent-foreground" },
  adjust: { label: "Adjusted", icon: RefreshCw, tone: "bg-warning/15 text-foreground" },
};
const POOL: { kind: FeedKind; text: string; qty: string; loc: string }[] = [
  { kind: "in", text: "Gypsum board 12.5mm", qty: "+240", loc: "Dock 2 → A-04" },
  { kind: "out", text: "C-stud 70mm, 3m", qty: "−90", loc: "B-11 → Dock 4" },
  { kind: "move", text: "Ceiling tile 600×600", qty: "36", loc: "C-02 → C-09" },
  { kind: "out", text: "Joint compound 20kg", qty: "−24", loc: "D-07 → Dock 1" },
  { kind: "in", text: "Insulation roll R3.5", qty: "+120", loc: "Dock 3 → E-01" },
  { kind: "adjust", text: "Drywall screws 32mm", qty: "−6", loc: "Cycle count F-03" },
  { kind: "out", text: "Gypsum board 12.5mm", qty: "−64", loc: "A-04 → Dock 2" },
  { kind: "move", text: "Metal track 92mm", qty: "18", loc: "B-03 → B-12" },
];
type FeedItem = { id: number; time: string; kind: FeedKind; text: string; qty: string; loc: string };
const timeAt = (n: number) => {
  const t = 9 * 60 + 41 + n;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
const seedFeed = (): FeedItem[] => [2, 1, 0].map((n) => ({ id: n - 3, time: timeAt(n - 3), ...POOL[POOL.length - 1 - n] }));

const ALERTS: { id: string; level: "high" | "medium" | "low"; title: string; detail: string }[] = [
  { id: "a1", level: "high", title: "Truck TR-221 running late", detail: "25 min behind on DL-5524, rush order." },
  { id: "a2", level: "medium", title: "Forklift F-07 battery at 12%", detail: "Swap or charge before the next pick wave." },
  { id: "a3", level: "medium", title: "Bay 4 humidity above limit", detail: "Gypsum pallets should move to Bay 2." },
  { id: "a4", level: "low", title: "Cycle count due in aisle F", detail: "Scheduled for 14:00." },
];
const LEVEL_DOT = { high: "bg-destructive", medium: "bg-warning", low: "bg-muted-foreground/60" } as const;

const TOP = ["Live board", "Docks", "Inventory", "Reports"];
const TABS: { key: "board" | "feed" | "alerts"; label: string; icon: LucideIcon }[] = [
  { key: "board", label: "Board", icon: LayoutDashboard },
  { key: "feed", label: "Movements", icon: ArrowRightLeft },
  { key: "alerts", label: "Alerts", icon: BellRing },
];

export function ScreenDashboardOps({ feedSpeed = 3200, paused: startPaused = false, className }: ScreenDashboardOpsProps) {
  const reduce = useReducedMotion();
  const [cards, setCards] = useState<Delivery[]>(INITIAL);
  const [col, setCol] = useState(0);
  const [tab, setTab] = useState<"board" | "feed" | "alerts">("board");
  const [top, setTop] = useState("Live board");
  const [feed, setFeed] = useState<FeedItem[]>(seedFeed);
  const [paused, setPaused] = useState(startPaused);
  const [acked, setAcked] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ id: string; from: number; to: number } | null>(null);
  const tick = useRef(0);

  useEffect(() => {
    if (paused) return;
    const t = window.setInterval(() => {
      const n = tick.current++;
      setFeed((f) => [{ id: n, time: timeAt(n), ...POOL[n % POOL.length] }, ...f].slice(0, 7));
    }, feedSpeed);
    return () => window.clearInterval(t);
  }, [paused, feedSpeed]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const advance = (id: string) => {
    const c = cards.find((x) => x.id === id);
    if (!c || c.col >= 3) return;
    setCards((all) => all.map((x) => (x.id === id ? { ...x, col: x.col + 1 } : x)));
    setToast({ id, from: c.col, to: c.col + 1 });
  };
  const undo = () => {
    if (!toast) return;
    setCards((all) => all.map((x) => (x.id === toast.id ? { ...x, col: toast.from } : x)));
    setToast(null);
  };

  const counts = COLUMNS.map((_, i) => cards.filter((c) => c.col === i).length);
  const open = ALERTS.filter((a) => !acked.has(a.id));
  const stats = [
    { label: "Open pick tasks", value: String(37 - counts[3] + 2), hint: "4 pickers active" },
    { label: "Docks busy", value: `${Math.min(6, counts[1] + 2)}/6`, hint: "Dock 5 free" },
    { label: "On-time rate", value: "94%", hint: "+2 pts this week" },
    { label: "Delivered today", value: String(22 + counts[3]), hint: "Goal 40" },
  ];

  const show = (t: "board" | "feed" | "alerts") => (tab === t ? "" : "hidden @3xl:block");

  return (
    <div className={cn("@container relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground", className)}>
      <header className="flex shrink-0 items-center gap-3 border-b bg-card px-4 py-2.5 @3xl:px-6">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Warehouse className="size-5" aria-hidden /></span>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold leading-tight tracking-tight">Warehouse ops</h1>
          <p className="truncate text-xs text-muted-foreground">Riverside DC · Shift A</p>
        </div>
        <nav aria-label="Sections" className="ms-6 hidden items-center gap-1 @5xl:flex">
          {TOP.map((t) => (
            <button key={t} type="button" aria-current={top === t ? "page" : undefined} onClick={() => setTop(t)} className={cn("relative h-9 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", top === t ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
              {top === t && <motion.span layoutId="ops-top" transition={SPRING} className="absolute inset-0 rounded-lg bg-muted" />}
              <span className="relative">{t}</span>
            </button>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <span className="flex h-8 items-center gap-2 rounded-full border bg-background px-3 text-xs font-medium">
            <span className="relative flex size-2"><span className={cn("absolute inset-0 rounded-full", paused ? "bg-muted-foreground" : "bg-success motion-safe:animate-ping opacity-60")} /><span className={cn("relative size-2 rounded-full", paused ? "bg-muted-foreground" : "bg-success")} /></span>
            {paused ? "Paused" : "Live"}
          </span>
          <button type="button" aria-pressed={paused} aria-label={paused ? "Resume live feed" : "Pause live feed"} onClick={() => setPaused((p) => !p)} className="flex size-10 items-center justify-center rounded-xl border bg-background transition-[background-color,transform] hover:bg-muted active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
          </button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-auto p-4 pb-24 @3xl:p-6 @3xl:pb-6">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 @5xl:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <section aria-label="Shift summary" className={cn("grid grid-cols-2 gap-3 @3xl:grid-cols-4 @3xl:gap-4", show("board"))}>
              {stats.map((s) => (
                <div key={s.label} className="rounded-2xl border bg-card p-3.5 shadow-card @3xl:p-4">
                  <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.p key={s.value} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={SPRING} className="mt-1 text-xl font-semibold tabular-nums tracking-tight @3xl:text-2xl">{s.value}</motion.p>
                  </AnimatePresence>
                  <p className="mt-0.5 text-xs text-muted-foreground">{s.hint}</p>
                </div>
              ))}
            </section>

            <section aria-label="Delivery board" className={show("board")}>
              <div role="tablist" aria-label="Delivery stage" className="mb-3 flex gap-1 rounded-xl bg-muted p-1 @3xl:hidden">
                {COLUMNS.map((c, i) => (
                  <button key={c.name} type="button" role="tab" aria-selected={col === i} onClick={() => setCol(i)} className={cn("relative h-10 min-w-0 flex-1 rounded-lg px-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", col === i ? "text-foreground" : "text-muted-foreground")}>
                    {col === i && <motion.span layoutId="ops-col" transition={SPRING} className="absolute inset-0 rounded-lg bg-card shadow-card" />}
                    <span className="relative truncate">{c.name} <span className="tabular-nums opacity-60">{counts[i]}</span></span>
                  </button>
                ))}
              </div>
              <LayoutGroup>
                <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-4">
                  {COLUMNS.map((c, i) => (
                    <div key={c.name} role="group" aria-label={`${c.name}, ${counts[i]} deliveries`} className={cn("min-w-0 flex-col gap-2 rounded-2xl bg-muted/50 p-2", col === i ? "flex" : "hidden @3xl:flex")}>
                      <div className="flex items-center gap-2 px-2 pt-1">
                        <span className={cn("size-2 rounded-full", c.dot)} aria-hidden />
                        <h2 className="text-xs font-semibold">{c.name}</h2>
                        <span className="ms-auto text-xs tabular-nums text-muted-foreground">{counts[i]}</span>
                      </div>
                      <ul className="flex min-h-24 flex-col gap-2">
                        <AnimatePresence initial={false}>
                          {cards.filter((x) => x.col === i).map((d) => (
                            <motion.li key={d.id} layout={!reduce} layoutId={d.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={SPRING} className="rounded-xl border bg-card p-3 shadow-card">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold tabular-nums">{d.id}</span>
                                {d.rush && <span className="rounded-full bg-destructive/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-destructive">Rush</span>}
                              </div>
                              <p className="mt-1 truncate text-sm font-medium">{d.customer}</p>
                              <p className="truncate text-xs text-muted-foreground">{d.site}</p>
                              <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">{d.items}</p>
                              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                                <Truck className="size-3.5" aria-hidden />{d.truck}
                                <Clock className="ms-auto size-3.5" aria-hidden /><span className="tabular-nums">{d.eta}</span>
                              </div>
                              {d.col < 3 ? (
                                <button type="button" onClick={() => advance(d.id)} aria-label={`${COLUMNS[d.col].action}: ${d.id}`} className="mt-2.5 flex h-10 w-full items-center justify-center gap-1 rounded-lg bg-primary/10 text-xs font-semibold text-primary transition-[background-color,transform] hover:bg-primary hover:text-primary-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                                  {COLUMNS[d.col].action}<ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />
                                </button>
                              ) : (
                                <p className="mt-2.5 flex h-10 items-center justify-center gap-1 rounded-lg bg-success/10 text-xs font-semibold text-success"><Check className="size-3.5" aria-hidden />Delivered</p>
                              )}
                            </motion.li>
                          ))}
                        </AnimatePresence>
                        {counts[i] === 0 && <li className="flex flex-1 items-center justify-center rounded-xl border border-dashed py-6 text-xs text-muted-foreground">Nothing here</li>}
                      </ul>
                    </div>
                  ))}
                </div>
              </LayoutGroup>
            </section>
          </div>

          <div className="flex min-w-0 flex-col gap-4 @3xl:grid @3xl:grid-cols-2 @5xl:flex">
            <section aria-label="Alerts" className={cn("rounded-2xl border bg-card p-4 shadow-card", show("alerts"))}>
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold"><TriangleExclamationPoint className="size-4 text-warning" aria-hidden />Alerts<span className="rounded-full bg-muted px-2 text-xs tabular-nums">{open.length}</span></h2>
                {open.length > 0 && <button type="button" onClick={() => setAcked(new Set(ALERTS.map((a) => a.id)))} className="h-9 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Clear all</button>}
              </div>
              <ul className="mt-2 flex flex-col">
                <AnimatePresence initial={false}>
                  {open.map((a) => (
                    <motion.li key={a.id} layout={!reduce} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
                      <div className="flex items-start gap-3 border-t py-3 first:border-t-0">
                        <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", LEVEL_DOT[a.level])} aria-hidden />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{a.title}</p>
                          <p className="text-xs text-muted-foreground">{a.detail}</p>
                        </div>
                        <button type="button" aria-label={`Acknowledge: ${a.title}`} onClick={() => setAcked((s) => new Set(s).add(a.id))} className="flex size-10 shrink-0 items-center justify-center rounded-xl border transition-[background-color,transform] hover:bg-muted active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><Check className="size-4" aria-hidden /></button>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
              {open.length === 0 && (
                <div className="flex flex-col items-center gap-1 py-8 text-center">
                  <span className="flex size-10 items-center justify-center rounded-full bg-success/12 text-success"><Check className="size-5" aria-hidden /></span>
                  <p className="text-sm font-medium">All clear</p>
                  <button type="button" onClick={() => setAcked(new Set())} className="mt-1 h-9 rounded-lg px-3 text-xs font-medium text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Restore alerts</button>
                </div>
              )}
            </section>

            <section aria-label="Stock movements" className={cn("rounded-2xl border bg-card p-4 shadow-card", show("feed"))}>
              <h2 className="flex items-center gap-2 text-sm font-semibold"><Boxes className="size-4 text-muted-foreground" aria-hidden />Stock movements</h2>
              <ul aria-live="off" className="mt-2 flex flex-col">
                <AnimatePresence initial={false}>
                  {feed.map((f) => {
                    const K = KIND[f.kind];
                    return (
                      <motion.li key={f.id} layout={!reduce} initial={{ opacity: 0, y: -14, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0 }} transition={SPRING} className="overflow-hidden">
                        <div className="flex items-center gap-3 border-t py-2.5 first:border-t-0">
                          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", K.tone)}><K.icon className="size-4" aria-hidden /></span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{f.text}</p>
                            <p className="truncate text-xs text-muted-foreground">{K.label} · {f.loc}</p>
                          </div>
                          <div className="text-end">
                            <p className="text-sm font-semibold tabular-nums">{f.qty}</p>
                            <p className="text-[11px] tabular-nums text-muted-foreground">{f.time}</p>
                          </div>
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </section>
          </div>
        </div>
      </main>

      <nav aria-label="Views" className="absolute inset-x-0 bottom-0 z-10 flex border-t bg-card/95 px-2 pb-4 pt-1.5 backdrop-blur @3xl:hidden">
        {TABS.map(({ key, label, icon: Icon }) => {
          const on = tab === key;
          return (
            <button key={key} type="button" onClick={() => setTab(key)} aria-current={on ? "page" : undefined} className={cn("relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "text-primary" : "text-muted-foreground")}>
              {on && <motion.span layoutId="ops-tab" transition={SPRING} className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-primary" />}
              <span className="relative"><Icon className="size-5" aria-hidden />{key === "alerts" && open.length > 0 && <span className="absolute -end-2 -top-1 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-primary-foreground">{open.length}</span>}</span>
              {label}
            </button>
          );
        })}
      </nav>

      <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-20 z-20 flex justify-center px-4 @3xl:bottom-6">
        <AnimatePresence>
          {toast && (
            <motion.div key={toast.id + toast.to} initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={SPRING} className="pointer-events-auto flex items-center gap-3 rounded-xl border bg-popover py-1.5 ps-4 pe-1.5 text-sm shadow-raised">
              <span><span className="font-semibold">{toast.id}</span> moved to {COLUMNS[toast.to].name}</span>
              <button type="button" onClick={undo} className="flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-primary transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><Undo2 className="size-4" aria-hidden />Undo</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
