// Welcome tour: a product walkthrough over a mock app. A dimmed overlay with a spotlight
// cut-out glides (spring) from one real element to the next while a tooltip card follows,
// placed beside, below or above the target so it never leaves the screen; on a phone the card
// becomes a sheet pinned to the top or bottom, whichever is farther from the target. Starts with
// a welcome card, then five steps (navigation, create, search, notifications, insights).
// Positions are measured from the live DOM (the screen may be scaled or resized) and re-measured
// on resize (the card uses physical left/top because those coordinates are measured, so it is
// already correct when the screen is mirrored). Keyboard: Enter/→ next, ← back, Esc skips, focus moves to the primary button on
// every step and returns to "Restart tour" when it ends. The overlay is a modal dialog while the
// tour runs (aria-modal), the app underneath is inert to pointers.

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Bell, BarChart3, Check, FolderKanban, Home, Inbox, Plus, Search, Sparkles, Users, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenWelcomeTourProps = {
  /** Space around the spotlighted element, in px. */
  padding?: number;
  /** Dim level of the overlay, 0 to 100. */
  dim?: number;
  /** Start the tour automatically. */
  autoStart?: boolean;
  className?: string;
};

const STEPS = [
  { id: "nav", title: "Move around fast", body: "Everything lives in the sidebar. Jump between projects, your inbox and your team in a click." },
  { id: "create", title: "Create anything", body: "Projects, tasks, docs and invites all start from here. It’s the shortcut you’ll use most." },
  { id: "search", title: "Find it in a flash", body: "Search across every project, file and person. Press ⌘K from anywhere to open it." },
  { id: "bell", title: "Never miss a mention", body: "Replies, assignments and deadlines collect here, so nothing slips through." },
  { id: "stats", title: "See how you’re doing", body: "Live numbers for your workspace. Click a card to drill into the details." },
] as const;

const NAV = [
  { label: "Home", icon: Home },
  { label: "Projects", icon: FolderKanban },
  { label: "Inbox", icon: Inbox },
  { label: "Team", icon: Users },
] as const;
const PROJECTS = [
  { name: "Website relaunch", due: "Dec 18", pct: 72, c: "var(--chart-1)" },
  { name: "Mobile app v2", due: "Jan 09", pct: 41, c: "var(--chart-2)" },
  { name: "Brand refresh", due: "Jan 24", pct: 18, c: "var(--chart-4)" },
];

type Box = { x: number; y: number; w: number; h: number };
const TIP_W = 320;

/** The pretend product underneath the tour. */
function MockApp() {
  return (
    <div className="flex h-full w-full bg-background text-foreground">
      <nav data-tour="nav" aria-label="Main" className="m-3 hidden w-56 shrink-0 flex-col rounded-2xl border bg-card p-3 shadow-card @3xl:flex">
        <div className="mb-3 flex items-center gap-2.5 px-2 py-1 text-[15px] font-semibold"><span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Sparkles className="size-4" /></span>Lumen</div>
        {NAV.map((n, i) => (
          <span key={n.label} className={cn("flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium", i === 0 ? "bg-muted" : "text-muted-foreground")}><n.icon className="size-[18px]" />{n.label}{n.label === "Inbox" && <span className="ms-auto rounded-full bg-primary px-1.5 text-[11px] text-primary-foreground">4</span>}</span>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-2 px-4 @3xl:ps-1 @3xl:pe-5">
          <span className="text-[17px] font-semibold @3xl:hidden">Home</span>
          <div className="ms-auto flex items-center gap-2">
            <span data-tour="search" className="flex h-10 items-center gap-2 rounded-xl border bg-card px-3 text-sm text-muted-foreground shadow-card @3xl:w-64"><Search className="size-4" /><span className="hidden @3xl:inline">Search…</span><kbd className="ms-auto hidden rounded border px-1.5 font-sans text-[11px] @3xl:inline">⌘K</kbd></span>
            <span data-tour="bell" className="relative flex size-10 items-center justify-center rounded-xl border bg-card shadow-card"><Bell className="size-[18px]" /><span className="absolute end-2.5 top-2.5 size-2 rounded-full bg-destructive ring-2 ring-card" /></span>
            <span data-tour="create" className="flex h-10 items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground shadow-card @3xl:px-4"><Plus className="size-4" /><span className="hidden @md:inline">New</span></span>
          </div>
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-hidden px-4 pb-4 @3xl:ps-1 @3xl:pe-5">
          <div><h2 className="text-xl font-semibold tracking-tight">Good morning, Ava</h2><p className="text-sm text-muted-foreground">You have 6 tasks due this week.</p></div>
          <div data-tour="stats" className="grid grid-cols-3 gap-2.5 @3xl:gap-3">
            {[["Tasks done", "128", "+14%"], ["On track", "9/12", "75%"], ["Hours", "86.5", "+3h"]].map(([k, v, d]) => (
              <div key={k} className="rounded-2xl border bg-card p-3 shadow-card @md:p-4"><p className="truncate text-xs text-muted-foreground">{k}</p><p className="mt-1 text-xl font-semibold tabular-nums @md:text-2xl">{v}</p><p className="text-xs font-medium text-success">{d}</p></div>
            ))}
          </div>
          <div className="rounded-2xl border bg-card shadow-card">
            <p className="border-b px-4 py-3 text-sm font-semibold">Active projects</p>
            {PROJECTS.map((p) => (
              <div key={p.name} className="flex items-center gap-3 border-b px-4 py-3 last:border-0">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.c }} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                <span className="hidden text-xs text-muted-foreground @md:inline">Due {p.due}</span>
                <span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted @md:w-32"><span className="block h-full rounded-full" style={{ width: `${p.pct}%`, background: p.c }} /></span>
              </div>
            ))}
          </div>
        </div>
        <nav data-tour="nav" aria-label="Main" className="grid h-14 shrink-0 grid-cols-4 border-t bg-card @3xl:hidden">
          {NAV.map((n, i) => <span key={n.label} className={cn("flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium", i === 0 ? "text-primary" : "text-muted-foreground")}><n.icon className="size-5" />{n.label}</span>)}
        </nav>
      </div>
    </div>
  );
}

export function ScreenWelcomeTour({ padding = 8, dim = 62, autoStart = true, className }: ScreenWelcomeTourProps) {
  const uid = useId();
  const maskId = `tour-${uid.replace(/[^a-zA-Z0-9]/g, "")}`;
  const [step, setStep] = useState(autoStart ? -1 : 99); // -1 welcome, 0..n-1 steps, 99 closed
  const [finished, setFinished] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const [size, setSize] = useState({ w: 1280, h: 800 });
  const [tipH, setTipH] = useState(190);
  const root = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const restart = useRef<HTMLButtonElement>(null);

  const open = step !== 99;
  const current = step >= 0 && step < STEPS.length ? STEPS[step] : null;

  const measure = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const rr = el.getBoundingClientRect();
    const s = rr.width / el.offsetWidth || 1;
    setSize({ w: el.offsetWidth, h: el.offsetHeight });
    if (tip.current) setTipH(tip.current.offsetHeight);
    if (!current) return setBox(null);
    const hit = Array.from(el.querySelectorAll<HTMLElement>(`[data-tour="${current.id}"]`)).find((n) => n.getBoundingClientRect().width > 0);
    if (!hit) return setBox(null);
    const r = hit.getBoundingClientRect();
    setBox({ x: (r.left - rr.left) / s - padding, y: (r.top - rr.top) / s - padding, w: r.width / s + padding * 2, h: r.height / s + padding * 2 });
  }, [current, padding]);

  useLayoutEffect(() => { measure(); }, [measure, step]);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);
  useEffect(() => { if (open) primary.current?.focus({ preventScroll: true }); }, [step, open]);

  const close = useCallback((done: boolean) => {
    setStep(99);
    setFinished(done);
    window.setTimeout(() => restart.current?.focus({ preventScroll: true }), 50);
  }, []);
  const next = useCallback(() => (step >= STEPS.length - 1 ? close(true) : setStep(step + 1)), [step, close]);
  const back = useCallback(() => setStep((s) => Math.max(-1, s - 1)), []);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const rtl = root.current ? getComputedStyle(root.current).direction === "rtl" : false;
        (e.key === "ArrowRight") !== rtl ? next() : back();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, next, back, close]);

  // ---- tooltip placement -------------------------------------------------
  const compact = size.w < 560;
  const tipW = compact ? size.w - 24 : TIP_W;
  let tx = (size.w - tipW) / 2;
  let ty = (size.h - tipH) / 2;
  let side: "top" | "bottom" | "start" | "center" = "center";
  if (box && current) {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    if (compact) {
      tx = 12;
      ty = cy > size.h / 2 ? 12 : size.h - tipH - 12;
      side = "center";
    } else if (box.h > size.h * 0.4) {
      tx = Math.min(size.w - tipW - 16, box.x + box.w + 14);
      ty = Math.max(16, Math.min(size.h - tipH - 16, cy - tipH / 2));
      side = "start";
    } else {
      const below = box.y + box.h + 14 + tipH <= size.h - 12;
      ty = below ? box.y + box.h + 14 : Math.max(12, box.y - tipH - 14);
      tx = Math.max(12, Math.min(size.w - tipW - 12, cx - tipW / 2));
      side = below ? "bottom" : "top";
    }
  }
  const arrowX = box ? Math.max(20, Math.min(tipW - 20, box.x + box.w / 2 - tx)) : 0;
  const spring = { type: "spring", stiffness: 260, damping: 30 } as const;

  return (
    <div ref={root} className={cn("relative h-full w-full overflow-hidden", className)}>
      <div aria-hidden={open} className={cn("size-full transition-[filter] duration-300", open && "pointer-events-none select-none")}>
        <MockApp />
      </div>

      <div className="absolute end-3 top-3 z-10">
        {!open && (
          <motion.button ref={restart} type="button" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} onClick={() => { setFinished(false); setStep(-1); }} className="hidden h-9 items-center gap-1.5 rounded-full border bg-popover px-3.5 text-xs font-medium shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 @md:flex">
            {finished ? <Check className="size-3.5 text-success" strokeWidth={3} /> : <Sparkles className="size-3.5" />}
            {finished ? "Tour complete · Restart" : "Restart tour"}
          </motion.button>
        )}
      </div>
      {!open && <button type="button" onClick={() => { setFinished(false); setStep(-1); }} className="absolute bottom-20 end-3 z-10 flex h-11 items-center gap-1.5 rounded-full border bg-popover px-4 text-xs font-medium shadow-raised @md:hidden focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><Sparkles className="size-3.5" />Restart tour</button>}

      <AnimatePresence>
        {open && (
          <motion.div key="tour" role="dialog" aria-modal="true" aria-label="Product tour" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="absolute inset-0 z-20">
            <svg className="absolute inset-0 size-full" width={size.w} height={size.h} aria-hidden>
              <defs>
                <mask id={maskId}>
                  <rect width="100%" height="100%" fill="white" />
                  <motion.rect rx="16" fill="black" initial={false} animate={box ? { x: box.x, y: box.y, width: box.w, height: box.h, opacity: 1 } : { x: size.w / 2, y: size.h / 2, width: 0, height: 0, opacity: 0 }} transition={spring} />
                </mask>
              </defs>
              <rect width="100%" height="100%" fill="var(--foreground)" fillOpacity={dim / 100} mask={`url(#${maskId})`} />
              <motion.rect rx="16" fill="none" stroke="var(--primary)" strokeWidth="2.5" initial={false} animate={box ? { x: box.x, y: box.y, width: box.w, height: box.h, opacity: 1 } : { opacity: 0 }} transition={spring} />
              {box && <motion.rect rx="16" fill="none" stroke="var(--primary)" strokeWidth="2" initial={false} animate={{ x: box.x - 5, y: box.y - 5, width: box.w + 10, height: box.h + 10, opacity: [0.5, 0, 0.5] }} transition={{ x: spring, y: spring, width: spring, height: spring, opacity: { duration: 2, repeat: Infinity } }} />}
            </svg>

            <motion.div ref={tip} initial={false} animate={{ x: tx, y: ty }} transition={spring} style={{ width: tipW }} className="absolute left-0 top-0 rounded-2xl border bg-popover p-5 text-popover-foreground shadow-raised">
              {side === "bottom" && <span aria-hidden className="absolute -top-1.5 size-3 rotate-45 border-s border-t bg-popover" style={{ left: arrowX - 6 }} />}
              {side === "top" && <span aria-hidden className="absolute -bottom-1.5 size-3 rotate-45 border-b border-e bg-popover" style={{ left: arrowX - 6 }} />}
              <button type="button" onClick={() => close(false)} aria-label="Skip tour" className="absolute end-2.5 top-2.5 flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"><X className="size-4" /></button>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
                  {current ? (
                    <>
                      <p className="text-xs font-medium text-primary tabular-nums">Step {step + 1} of {STEPS.length}</p>
                      <h2 id={`${uid}-t`} className="mt-1 pe-8 text-[17px] font-semibold tracking-tight">{current.title}</h2>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{current.body}</p>
                    </>
                  ) : (
                    <>
                      <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><BarChart3 className="size-5" /></span>
                      <h2 id={`${uid}-t`} className="mt-3 text-[19px] font-semibold tracking-tight">Welcome to Lumen</h2>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">Take a 30-second tour of the five things worth knowing. You can restart it any time.</p>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>

              <div className="mt-4 flex items-center justify-between gap-2">
                <div className="flex gap-1.5" aria-hidden>
                  {STEPS.map((s, i) => <motion.span key={s.id} initial={false} animate={{ width: i === step ? 18 : 6, opacity: i <= step ? 1 : 0.3 }} className="h-1.5 rounded-full bg-primary" />)}
                </div>
                <div className="flex items-center gap-1.5">
                  {step === -1 ? (
                    <button type="button" onClick={() => close(false)} className="h-10 rounded-lg px-3 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Maybe later</button>
                  ) : (
                    <button type="button" onClick={back} className="h-10 rounded-lg px-3 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Back</button>
                  )}
                  <motion.button ref={primary} type="button" whileTap={{ scale: 0.96 }} onClick={next} className="flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card hover:brightness-110 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    {step === -1 ? "Start tour" : step === STEPS.length - 1 ? "Finish" : "Next"}
                    {step < STEPS.length - 1 && <ArrowRight className="size-4 rtl:-scale-x-100" />}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
