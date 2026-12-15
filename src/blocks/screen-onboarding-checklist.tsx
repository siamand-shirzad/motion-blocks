// Dashboard with a "Get started" checklist. The checklist is a collapsible card with a
// progress ring; each task expands to explain itself and offer a one-tap action, the check
// circle toggles it directly, and finishing the fifth task bursts SVG confetti out of the ring
// and folds the card into a "You're all set" banner. The page around it loads as skeletons and
// resolves into stat cards with count-up numbers, an area chart and recent activity.
// Layout is by container query: a labelled sidebar on desktop, an icon rail on tablet, a bottom
// tab bar on a phone. Accessibility: the card header is a disclosure button (aria-expanded),
// tasks are a list of checkbox buttons (role="checkbox"), progress is announced politely.

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, animate, motion } from "motion/react";
import { Bell, Check, ChevronDown, CircleDollarSign, CreditCard, FolderPlus, Home, LayoutDashboard, PartyPopper, Plug, Search, Settings, Sparkles, Upload, UserPlus, Users } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenOnboardingChecklistProps = {
  /** Tasks already completed when the screen opens. */
  initialDone?: number;
  /** Skeleton time before content appears, in ms. */
  loadingMs?: number;
  className?: string;
};

const TASKS = [
  { id: "project", title: "Create your first project", body: "Projects keep tasks, files and conversations together. Start from a template or a blank page.", action: "Create project", icon: FolderPlus },
  { id: "invite", title: "Invite a teammate", body: "Work moves faster with company. Invite someone by email and they’ll join in seconds.", action: "Send invite", icon: UserPlus },
  { id: "connect", title: "Connect your calendar", body: "See deadlines next to meetings and let Lumen find the best time to focus.", action: "Connect calendar", icon: Plug },
  { id: "import", title: "Import existing data", body: "Bring in a CSV or sync from another tool. We map the columns for you.", action: "Import data", icon: Upload },
  { id: "billing", title: "Add a payment method", body: "Keep going after the trial ends. You won’t be charged until day 15.", action: "Add card", icon: CreditCard },
] as const;

const NAV = [
  { label: "Home", icon: Home },
  { label: "Projects", icon: LayoutDashboard },
  { label: "People", icon: Users },
  { label: "Settings", icon: Settings },
] as const;

const STATS = [
  { label: "Revenue", value: 48210, prefix: "$", delta: "+12.4%", up: true },
  { label: "Active users", value: 3842, delta: "+8.1%", up: true },
  { label: "Conversion", value: 4.7, suffix: "%", decimals: 1, delta: "-0.6%", up: false },
  { label: "Open tickets", value: 23, delta: "-14%", up: true },
] as const;

const ACTIVITY = [
  { who: "Priya N.", what: "commented on", target: "Q3 roadmap", when: "4m" },
  { who: "Leo K.", what: "completed", target: "Billing migration", when: "32m" },
  { who: "Maya R.", what: "uploaded", target: "brand-assets.zip", when: "2h" },
  { who: "Noah B.", what: "invited", target: "3 contractors", when: "5h" },
] as const;

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function CountUp({ to, prefix = "", suffix = "", decimals = 0 }: { to: number; prefix?: string; suffix?: string; decimals?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const c = animate(0, to, { duration: 1.1, ease: [0.16, 1, 0.3, 1], onUpdate: setV });
    return () => c.stop();
  }, [to]);
  return <span className="tabular-nums">{prefix}{v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</span>;
}

function Ring({ value, total, size = 56 }: { value: number; total: number; size?: number }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${value} of ${total} tasks complete`}>
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth="6" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={value === total ? "var(--success)" : "var(--primary)"} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - value / total) }} transition={{ type: "spring", stiffness: 120, damping: 22 }} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[13px] font-semibold tabular-nums">{value}/{total}</span>
    </div>
  );
}

/** A burst of confetti pieces flying out from the top-start corner (where the ring sits). */
function Confetti({ burst }: { burst: number }) {
  const pieces = useMemo(
    () => Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2 + (i % 3) * 0.2;
      const d = 90 + (i % 5) * 38;
      return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8 + 40, r: (i * 67) % 360, c: COLORS[i % 5], w: 6 + (i % 3) * 3, round: i % 4 === 0, delay: (i % 6) * 0.015 };
    }),
    [],
  );
  return (
    <div aria-hidden key={burst} className="pointer-events-none absolute start-11 top-11 z-20 size-0">
      {pieces.map((p, i) => (
        <motion.span key={i} initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }} animate={{ x: p.x, y: [0, p.y - 70, p.y + 40], opacity: [1, 1, 0], scale: 1, rotate: p.r * 3 }} transition={{ duration: 1.5, ease: "easeOut", delay: p.delay }} className={cn("absolute", p.round ? "rounded-full" : "rounded-[2px]")} style={{ width: p.w, height: p.round ? p.w : p.w * 0.45, background: p.c }} />
      ))}
    </div>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("rounded-lg bg-muted motion-safe:animate-pulse", className)} />;
}

function AreaChart() {
  const pts = [22, 30, 26, 38, 34, 48, 44, 58, 52, 66, 61, 78];
  const w = 480, h = 150;
  const xs = (i: number) => (i / (pts.length - 1)) * w;
  const ys = (v: number) => h - 10 - (v / 90) * (h - 20);
  const line = pts.map((v, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)} ${ys(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-40 w-full" preserveAspectRatio="none" role="img" aria-label="Revenue grew steadily over twelve weeks">
      <defs><linearGradient id="oc-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--chart-1)" stopOpacity=".3" /><stop offset="1" stopColor="var(--chart-1)" stopOpacity="0" /></linearGradient></defs>
      {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={w} y1={h * f} y2={h * f} stroke="var(--border)" strokeDasharray="3 5" />)}
      <motion.path d={`${line} L${w} ${h} L0 ${h}Z`} fill="url(#oc-area)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.8 }} />
      <motion.path d={line} fill="none" stroke="var(--chart-1)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: "easeOut" }} />
    </svg>
  );
}

export function ScreenOnboardingChecklist({ initialDone = 2, loadingMs = 900, className }: ScreenOnboardingChecklistProps) {
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState<string[]>(() => TASKS.slice(0, initialDone).map((t) => t.id));
  const [open, setOpen] = useState(true);
  const [active, setActive] = useState<string | null>(() => TASKS[initialDone]?.id ?? null);
  const [burst, setBurst] = useState(0);
  const [tab, setTab] = useState("Home");
  const wasComplete = useRef(initialDone >= TASKS.length);
  useEffect(() => {
    const t = window.setTimeout(() => setLoading(false), loadingMs);
    return () => window.clearTimeout(t);
  }, [loadingMs]);

  const complete = done.length === TASKS.length;
  useEffect(() => {
    if (complete && !wasComplete.current) {
      setBurst((b) => b + 1);
      const t = window.setTimeout(() => setOpen(false), 1800);
      wasComplete.current = true;
      return () => window.clearTimeout(t);
    }
    if (!complete) wasComplete.current = false;
  }, [complete]);

  const toggle = (id: string, force?: boolean) => {
    setDone((d) => {
      const has = d.includes(id);
      const on = force ?? !has;
      if (on === has) return d;
      return on ? [...d, id] : d.filter((x) => x !== id);
    });
    // Advance the open row to the next unfinished task after completing one.
    if (force !== false) {
      const idx = TASKS.findIndex((t) => t.id === id);
      const nxt = TASKS.find((t, i) => i > idx && !done.includes(t.id)) ?? TASKS.find((t) => t.id !== id && !done.includes(t.id));
      setActive(nxt?.id ?? null);
    }
  };

  return (
    <div className={cn("relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground @3xl:flex-row", className)}>
      <nav aria-label="Main" className="hidden w-16 shrink-0 flex-col items-center gap-1 border-e bg-card/60 py-4 @3xl:flex @5xl:w-56 @5xl:items-stretch @5xl:px-3">
        <div className="mb-4 flex items-center gap-2.5 px-2 text-[15px] font-semibold tracking-tight">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Sparkles className="size-[18px]" /></span>
          <span className="hidden @5xl:inline">Lumen</span>
        </div>
        {NAV.map((n) => (
          <button key={n.label} type="button" aria-current={tab === n.label ? "page" : undefined} aria-label={n.label} onClick={() => setTab(n.label)} className="relative flex h-10 w-10 items-center gap-3 rounded-xl px-[0.6rem] text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-[current=page]:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 @5xl:w-full">
            {tab === n.label && <motion.span layoutId="oc-nav" className="absolute inset-0 rounded-xl bg-muted" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <n.icon className="relative size-[18px] shrink-0" />
            <span className="relative hidden @5xl:inline">{n.label}</span>
          </button>
        ))}
      </nav>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4 @md:px-6">
          <h1 className="text-[17px] font-semibold tracking-tight">{tab === "Home" ? "Dashboard" : tab}</h1>
          <div className="ms-auto flex items-center gap-2">
            <label className="relative hidden @3xl:block">
              <span className="sr-only">Search</span>
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input placeholder="Search" className="h-9 w-56 rounded-lg border bg-card ps-9 pe-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30" />
            </label>
            <button type="button" aria-label="Notifications" className="relative flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><Bell className="size-[18px]" /><span className="absolute end-2.5 top-2.5 size-2 rounded-full bg-destructive ring-2 ring-background" /></button>
            <span className="flex size-9 items-center justify-center rounded-full bg-chart-4 text-xs font-semibold text-primary-foreground" aria-label="Signed in as Ava Thompson">AT</span>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto p-4 @md:p-6">
          <div className="mx-auto grid max-w-[72rem] gap-5 @5xl:grid-cols-[minmax(0,1fr)_21rem]">
            <div className="min-w-0 space-y-5">
              <div>
                <h2 className="text-xl font-semibold tracking-tight @md:text-2xl">Welcome, Ava</h2>
                <p className="mt-1 text-sm text-muted-foreground">Here’s what’s happening with Northwind today.</p>
              </div>

              <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
                {STATS.map((s, i) => (
                  <div key={s.label} className="rounded-2xl border bg-card p-4 shadow-card">
                    {loading ? (<><Skeleton className="h-3.5 w-16" /><Skeleton className="mt-3 h-7 w-24" /><Skeleton className="mt-3 h-3 w-12" /></>) : (
                      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, type: "spring", stiffness: 300, damping: 26 }}>
                        <p className="text-[13px] text-muted-foreground">{s.label}</p>
                        <p className="mt-1.5 text-2xl font-semibold tracking-tight"><CountUp to={s.value} prefix={"prefix" in s ? s.prefix : ""} suffix={"suffix" in s ? s.suffix : ""} decimals={"decimals" in s ? s.decimals : 0} /></p>
                        <p className={cn("mt-1 text-xs font-medium", s.up ? "text-success" : "text-destructive")}>{s.delta} <span className="font-normal text-muted-foreground">vs last week</span></p>
                      </motion.div>
                    )}
                  </div>
                ))}
              </div>

              <section aria-label="Revenue" className="rounded-2xl border bg-card p-4 shadow-card @md:p-5">
                <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Revenue</h3><span className="flex items-center gap-1 text-xs text-muted-foreground"><CircleDollarSign className="size-3.5" /> Last 12 weeks</span></div>
                <div dir="ltr" className="mt-3">{loading ? <Skeleton className="h-40 w-full" /> : <AreaChart />}</div>
              </section>

              <section aria-label="Recent activity" className="rounded-2xl border bg-card shadow-card">
                <h3 className="border-b px-4 py-3 text-sm font-semibold @md:px-5">Recent activity</h3>
                <ul className="divide-y">
                  {ACTIVITY.map((a, i) => (
                    <li key={a.who} className="flex items-center gap-3 px-4 py-3 @md:px-5">
                      {loading ? <><Skeleton className="size-8 rounded-full" /><Skeleton className="h-4 flex-1" /></> : (
                        <motion.div className="flex min-w-0 flex-1 items-center gap-3" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.06 }}>
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-primary-foreground" style={{ background: COLORS[i % 5] }}>{a.who.split(" ").map((w) => w[0]).join("")}</span>
                          <p className="min-w-0 flex-1 truncate text-sm"><span className="font-medium">{a.who}</span> <span className="text-muted-foreground">{a.what}</span> {a.target}</p>
                          <span className="text-xs text-muted-foreground">{a.when}</span>
                        </motion.div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {/* checklist: first in reading order on small frames */}
            <aside aria-label="Get started" className="order-first @5xl:order-none">
              <section className="relative overflow-hidden rounded-2xl border bg-card shadow-card @5xl:sticky @5xl:top-0">
                <Confetti burst={burst} />
                <button type="button" aria-expanded={open} aria-controls="oc-tasks" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3.5 p-4 text-start transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50">
                  {complete ? (
                    <motion.span initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400, damping: 14 }} className="flex size-14 shrink-0 items-center justify-center rounded-full bg-success/15 text-success"><PartyPopper className="size-6" /></motion.span>
                  ) : <Ring value={done.length} total={TASKS.length} />}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{complete ? "You’re all set!" : "Get started with Lumen"}</span>
                    <span className="block text-[13px] text-muted-foreground" aria-live="polite">{complete ? "Every step is done. Nice work." : `${TASKS.length - done.length} step${TASKS.length - done.length === 1 ? "" : "s"} left · about ${Math.max(1, (TASKS.length - done.length) * 2)} min`}</span>
                  </span>
                  <ChevronDown className={cn("size-5 shrink-0 text-muted-foreground transition-transform duration-300", open && "rotate-180")} />
                </button>

                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div id="oc-tasks" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 34 }} className="overflow-hidden">
                      <ul className="border-t p-2">
                        {TASKS.map((t) => {
                          const isDone = done.includes(t.id);
                          const isOpen = active === t.id && !isDone;
                          return (
                            <li key={t.id} className={cn("rounded-xl transition-colors", isOpen && "bg-accent/50")}>
                              <div className="flex items-center gap-1">
                                <button type="button" role="checkbox" aria-checked={isDone} aria-label={`${t.title}: ${isDone ? "done" : "not done"}`} onClick={() => toggle(t.id)} className="flex size-11 shrink-0 items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                                  <motion.span animate={{ scale: isDone ? [1, 1.25, 1] : 1 }} transition={{ duration: 0.3 }} className={cn("flex size-[1.4rem] items-center justify-center rounded-full border-2 transition-colors", isDone ? "border-success bg-success text-primary-foreground" : "border-input bg-card")}>
                                    <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><motion.path d="M5 12.5 10 17.5 19 7" initial={false} animate={{ pathLength: isDone ? 1 : 0 }} transition={{ duration: 0.25 }} /></svg>
                                  </motion.span>
                                </button>
                                <button type="button" aria-expanded={isOpen} disabled={isDone} onClick={() => setActive(isOpen ? null : t.id)} className={cn("flex h-11 min-w-0 flex-1 items-center rounded-lg pe-2 text-start text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", isDone && "text-muted-foreground line-through decoration-muted-foreground/60")}>
                                  <span className="truncate">{t.title}</span>
                                </button>
                              </div>
                              <AnimatePresence initial={false}>
                                {isOpen && (
                                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 340, damping: 34 }} className="overflow-hidden">
                                    <div className="ps-12 pe-3 pb-3">
                                      <p className="text-[13px] leading-relaxed text-muted-foreground">{t.body}</p>
                                      <button type="button" onClick={() => toggle(t.id, true)} className="mt-3 flex h-10 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-card transition-[filter,transform] hover:brightness-110 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><t.icon className="size-4" />{t.action}</button>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </li>
                          );
                        })}
                      </ul>
                      {complete && <button type="button" onClick={() => { setDone([]); setActive(TASKS[0].id); }} className="mb-3 ms-4 flex h-9 items-center rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><Check className="me-1 size-3.5" />Reset checklist</button>}
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            </aside>
          </div>
        </main>

        <nav aria-label="Main" className="grid shrink-0 grid-cols-4 border-t bg-card/90 pb-2 backdrop-blur @3xl:hidden">
          {NAV.map((n) => (
            <button key={n.label} type="button" aria-current={tab === n.label ? "page" : undefined} onClick={() => setTab(n.label)} className="relative flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground aria-[current=page]:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50">
              {tab === n.label && <motion.span layoutId="oc-tab" className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-primary" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <n.icon className="size-5" />{n.label}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
