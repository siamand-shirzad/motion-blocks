// Profile screen: a cover with an overlapping avatar, a Follow button that rolls the follower
// count, stats, and three tabs (Overview, Activity, Projects) with a springing underline.
// Overview has an about card, skill chips and a contribution heatmap; Activity is a filterable
// timeline whose entries rise in one after another; Projects is a grid of cards you can star.
//
// Press is the gesture: follow, star, filter, switch tabs, message. Tabs support arrow keys and
// the underline slides between them. The tab bar sticks to the top of the scrolling area. Layout
// is container-query only (@3xl, @5xl): phones stack everything and the heatmap scrolls sideways.
// Reduced motion calms springs; the toast is a polite live region.

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Calendar, Check, Eye, GitCommitHorizontal, GitPullRequest, Globe, Link, MapPin, MessageSquare, Plus, Star, Upload, UserPlus, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenProfileProps = {
  /** Cover height in px on desktop. */
  coverHeight?: number;
  /** Tab shown first. */
  tab?: "Overview" | "Activity" | "Projects";
  className?: string;
};

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
const TABS = ["Overview", "Activity", "Projects"] as const;
type Tab = (typeof TABS)[number];

type Kind = "commit" | "comment" | "merge" | "star" | "publish" | "review";
const KINDS: Record<Kind, { icon: LucideIcon; label: string; tone: string }> = {
  commit: { icon: GitCommitHorizontal, label: "Commits", tone: "bg-primary/12 text-primary" },
  comment: { icon: MessageSquare, label: "Comments", tone: "bg-accent text-accent-foreground" },
  merge: { icon: GitPullRequest, label: "Merges", tone: "bg-success/12 text-success" },
  star: { icon: Star, label: "Stars", tone: "bg-warning/20 text-foreground" },
  publish: { icon: Upload, label: "Releases", tone: "bg-destructive/12 text-destructive" },
  review: { icon: Eye, label: "Reviews", tone: "bg-muted text-muted-foreground" },
};
const TIMELINE: { day: string; items: { kind: Kind; text: string; meta: string; time: string }[] }[] = [
  { day: "Today", items: [
    { kind: "merge", text: "Merged pull request #482 into atlas/main", meta: "Add focus ring tokens to every input", time: "11:42" },
    { kind: "comment", text: "Commented on “Tab bar motion spec”", meta: "Springs at 420/36 feel right on both platforms.", time: "10:15" },
    { kind: "commit", text: "Pushed 3 commits to orbit/onboarding", meta: "Skeleton states, empty states, error copy", time: "09:03" },
  ] },
  { day: "Yesterday", items: [
    { kind: "publish", text: "Published Atlas 2.4.0", meta: "14 components, 3 breaking token renames", time: "17:30" },
    { kind: "review", text: "Reviewed pull request #477 from Daniel Okoye", meta: "Approved with two small suggestions", time: "15:12" },
    { kind: "star", text: "Starred tidal/motion-kit", meta: "Spring presets for React and SwiftUI", time: "12:48" },
  ] },
  { day: "Earlier this week", items: [
    { kind: "commit", text: "Pushed 7 commits to pulse/dashboard", meta: "Range tabs, hover crosshair, KPI roll", time: "Mon" },
    { kind: "comment", text: "Commented on “Billing page layout”", meta: "Let's keep the yearly toggle above the plans.", time: "Mon" },
  ] },
];

const PROJECTS = [
  { name: "Atlas design system", blurb: "Tokens, components and motion guidelines used across every product.", progress: 92, tags: ["Design", "React"], stars: 842, tone: 0 },
  { name: "Orbit mobile app", blurb: "Native-feeling onboarding and checkout flows for iOS and Android.", progress: 64, tags: ["Mobile", "Motion"], stars: 316, tone: 1 },
  { name: "Pulse analytics", blurb: "Dashboards with rolling numbers, live charts and range controls.", progress: 78, tags: ["Data", "Charts"], stars: 529, tone: 2 },
  { name: "Ledger billing", blurb: "Plans, invoices and a payment form that never feels like a form.", progress: 45, tags: ["Payments"], stars: 187, tone: 3 },
  { name: "Harbor docs", blurb: "A documentation site with instant search and copy-ready examples.", progress: 100, tags: ["Docs"], stars: 254, tone: 4 },
  { name: "Tidal motion kit", blurb: "Spring presets and gesture recipes, shared by web and native.", progress: 58, tags: ["Motion", "Open source"], stars: 1204, tone: 0 },
];
const ART = ["from-primary to-chart-4", "from-chart-2 to-primary", "from-chart-3 to-chart-5", "from-chart-4 to-chart-1", "from-chart-1 to-chart-2"];
const SKILLS = ["Interaction design", "Design systems", "Motion", "React", "Prototyping", "Accessibility", "Figma", "User research"];
const STATS = [
  { label: "Projects", value: 24 },
  { label: "Contributions", value: 3402 },
];

function Digit({ d }: { d: number }) {
  return (
    <span aria-hidden className="relative inline-block h-[1.15em] w-[0.6em] overflow-hidden">
      <motion.span className="absolute inset-x-0 top-0 flex flex-col" initial={false} animate={{ y: `${-d * 10}%` }} transition={{ type: "spring", stiffness: 170, damping: 22 }}>
        {Array.from({ length: 10 }, (_, n) => <span key={n} className="flex h-[1.15em] items-center justify-center">{n}</span>)}
      </motion.span>
    </span>
  );
}
function Roll({ value, className }: { value: number; className?: string }) {
  const text = value.toLocaleString("en-US");
  return (
    <span dir="ltr" className={cn("inline-flex items-center tabular-nums leading-none", className)}>
      <span className="sr-only">{text}</span>
      {[...text].map((ch, i) => (/\d/.test(ch) ? <Digit key={text.length - i} d={Number(ch)} /> : <span key={text.length - i} aria-hidden>{ch}</span>))}
    </span>
  );
}

function Heatmap() {
  const weeks = 26;
  const level = (w: number, d: number) => {
    const h = (w * 37 + d * 17 + ((w * d) % 5) * 13) % 23;
    return h > 20 ? 4 : h > 16 ? 3 : h > 11 ? 2 : h > 6 ? 1 : 0;
  };
  const cls = ["bg-muted", "bg-primary/25", "bg-primary/45", "bg-primary/70", "bg-primary"];
  const [tip, setTip] = useState<string | null>(null);
  return (
    <div>
      <div className="overflow-x-auto pb-1" dir="ltr">
        <div className="inline-grid grid-flow-col grid-rows-7 gap-[3px]" onPointerLeave={() => setTip(null)}>
          {Array.from({ length: weeks * 7 }, (_, i) => {
            const w = Math.floor(i / 7);
            const d = i % 7;
            const l = level(w, d);
            return (
              <motion.span key={i} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: Math.min(0.5, w * 0.012), duration: 0.25 }} onPointerEnter={() => setTip(`${l * 3 + (d % 2)} contributions, week ${w + 1}`)} className={cn("size-3 rounded-[3px] transition-transform hover:scale-125", cls[l])} />
            );
          })}
        </div>
      </div>
      <p aria-live="polite" className="mt-2 flex h-4 items-center justify-between text-xs text-muted-foreground"><span>{tip ?? "Last 6 months"}</span><span className="flex items-center gap-1">Less {cls.map((c) => <span key={c} className={cn("size-2.5 rounded-[2px]", c)} />)} More</span></p>
    </div>
  );
}

export function ScreenProfile({ coverHeight = 144, tab: startTab = "Overview", className }: ScreenProfileProps) {
  const id = useId();
  const [tab, setTab] = useState<Tab>(startTab);
  const [following, setFollowing] = useState(false);
  const [filter, setFilter] = useState<"All" | Kind>("All");
  const [starred, setStarred] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  const onTabKey = (e: KeyboardEvent, i: number) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const next = e.key === "ArrowRight" ? i + (rtl ? -1 : 1) : e.key === "ArrowLeft" ? i - (rtl ? -1 : 1) : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const n = (next + TABS.length) % TABS.length;
    setTab(TABS[n]);
    tabRefs.current[n]?.focus();
  };

  const visible = useMemo(() => TIMELINE.map((g) => ({ ...g, items: g.items.filter((i) => filter === "All" || i.kind === filter) })).filter((g) => g.items.length), [filter]);

  return (
    <div className={cn("@container relative h-full w-full overflow-auto bg-background text-foreground", className)}>
      <header>
        <div aria-hidden className="relative overflow-hidden bg-gradient-to-br from-primary via-chart-4 to-chart-2" style={{ height: coverHeight }}>
          <svg className="absolute inset-0 size-full opacity-25" aria-hidden>
            <defs><pattern id={`${id}-dots`} width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.5" fill="var(--primary-foreground)" /></pattern></defs>
            <rect width="100%" height="100%" fill={`url(#${id}-dots)`} />
          </svg>
          <motion.span initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...SPRING, delay: 0.1 }} className="absolute -bottom-16 end-10 size-48 rounded-full bg-primary-foreground/15" />
          <motion.span initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...SPRING, delay: 0.2 }} className="absolute -top-10 start-1/3 size-32 rounded-full bg-primary-foreground/10" />
        </div>
        <div className="mx-auto max-w-5xl px-4 @3xl:px-8">
          <div className="-mt-10 flex flex-col gap-4 @3xl:-mt-12 @3xl:flex-row @3xl:items-end">
            <motion.span initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING} className="flex size-20 shrink-0 items-center justify-center rounded-full border-4 border-background bg-accent text-2xl font-semibold text-accent-foreground shadow-raised @3xl:size-24 @3xl:text-3xl">MC</motion.span>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-semibold tracking-tight @3xl:text-2xl">Maya Chen</h1>
              <p className="text-sm text-muted-foreground">Staff product designer at Acme Studio</p>
              <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span className="flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />Lisbon, Portugal</span><span className="flex items-center gap-1"><Calendar className="size-3.5" aria-hidden />Joined March 2021</span></p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" aria-pressed={following} onClick={() => { setFollowing((f) => !f); setToast(following ? "Unfollowed Maya" : "Following Maya"); }} className={cn("relative flex h-11 min-w-32 items-center justify-center gap-2 overflow-hidden rounded-xl px-4 text-sm font-medium shadow-card transition-[background-color,color,transform] active:scale-[0.96]", FOCUS, following ? "border bg-card text-foreground" : "bg-primary text-primary-foreground")}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={String(following)} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ duration: 0.16 }} className="flex items-center gap-2">
                    {following ? <><Check className="size-4" aria-hidden />Following</> : <><UserPlus className="size-4" aria-hidden />Follow</>}
                  </motion.span>
                </AnimatePresence>
              </button>
              <button type="button" onClick={() => setToast("Conversation opened")} className={cn("flex h-11 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-medium transition-[background-color,transform] hover:bg-muted active:scale-[0.96]", FOCUS)}><MessageSquare className="size-4" aria-hidden />Message</button>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border bg-card p-3 shadow-card @3xl:p-4"><dt className="text-xs text-muted-foreground">Followers</dt><dd className="mt-1 text-xl font-semibold @3xl:text-2xl"><Roll value={1284 + (following ? 1 : 0)} /></dd></div>
            {STATS.map((s) => <div key={s.label} className="rounded-2xl border bg-card p-3 shadow-card @3xl:p-4"><dt className="truncate text-xs text-muted-foreground">{s.label}</dt><dd className="mt-1 text-xl font-semibold @3xl:text-2xl"><Roll value={s.value} /></dd></div>)}
          </dl>
        </div>
      </header>

      <nav aria-label="Profile sections" className="sticky top-0 z-10 mt-5 border-b bg-background/90 backdrop-blur">
        <div role="tablist" aria-label="Profile" className="mx-auto flex max-w-5xl px-2 @3xl:px-6">
          {TABS.map((t, i) => (
            <button key={t} ref={(el) => { tabRefs.current[i] = el; }} id={`${id}-tab-${t}`} role="tab" type="button" aria-selected={tab === t} aria-controls={`${id}-panel`} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)} onKeyDown={(e) => onTabKey(e, i)} className={cn("relative h-12 flex-1 px-4 text-sm font-medium transition-colors @3xl:flex-none", FOCUS, tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
              {t}
              {tab === t && <motion.span layoutId={`${id}-ul`} transition={SPRING} className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary" />}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-5xl p-4 @3xl:p-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tab}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
            {tab === "Overview" && (
              <div className="grid gap-4 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
                <div className="flex min-w-0 flex-col gap-4">
                  <section aria-label="About" className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
                    <h2 className="text-sm font-semibold">About</h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Designing calm, fast interfaces for teams who ship weekly. Currently leading the Atlas design system and exploring how motion can explain what software is doing. Previously at two startups and one very large bank.</p>
                    <div className="mt-4 flex flex-wrap gap-2 text-xs"><span className="flex items-center gap-1.5 rounded-full border px-3 py-1.5"><Globe className="size-3.5" aria-hidden />mayachen.design</span><span className="flex items-center gap-1.5 rounded-full border px-3 py-1.5"><Link className="size-3.5" aria-hidden />github.com/mayachen</span></div>
                  </section>
                  <section aria-label="Contributions" className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
                    <h2 className="mb-3 text-sm font-semibold">Contributions</h2>
                    <Heatmap />
                  </section>
                </div>
                <section aria-label="Skills" className="h-fit rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
                  <h2 className="text-sm font-semibold">Skills</h2>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {SKILLS.map((s, i) => <motion.li key={s} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...SPRING, delay: 0.03 * i }} className="rounded-full bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground">{s}</motion.li>)}
                  </ul>
                </section>
              </div>
            )}

            {tab === "Activity" && (
              <div>
                <div role="group" aria-label="Filter activity" className="-mx-1 mb-5 flex gap-1.5 overflow-x-auto px-1 pb-1">
                  {(["All", ...Object.keys(KINDS)] as ("All" | Kind)[]).map((k) => (
                    <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={cn("relative h-10 shrink-0 rounded-full border px-4 text-xs font-medium capitalize transition-colors", FOCUS, filter === k ? "border-transparent text-primary-foreground" : "text-muted-foreground hover:bg-muted")}>
                      {filter === k && <motion.span layoutId={`${id}-f`} transition={SPRING} className="absolute inset-0 rounded-full bg-primary" />}
                      <span className="relative">{k}</span>
                    </button>
                  ))}
                </div>
                <div className="flex flex-col gap-6">
                  {visible.map((g) => (
                    <section key={g.day} aria-label={g.day}>
                      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{g.day}</h2>
                      <ol className="relative flex flex-col gap-4 before:absolute before:inset-y-2 before:start-[17px] before:w-px before:bg-border">
                        {g.items.map((it, i) => {
                          const K = KINDS[it.kind];
                          return (
                            <motion.li key={it.text} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: i * 0.06 }} className="relative flex gap-3">
                              <span className={cn("relative z-[1] flex size-9 shrink-0 items-center justify-center rounded-full ring-4 ring-background", K.tone)}><K.icon className="size-4" aria-hidden /></span>
                              <div className="min-w-0 flex-1 rounded-2xl border bg-card p-3 shadow-card">
                                <div className="flex items-start justify-between gap-3"><p className="text-sm font-medium">{it.text}</p><time className="shrink-0 text-xs tabular-nums text-muted-foreground">{it.time}</time></div>
                                <p className="mt-0.5 text-sm text-muted-foreground">{it.meta}</p>
                              </div>
                            </motion.li>
                          );
                        })}
                      </ol>
                    </section>
                  ))}
                  {visible.length === 0 && (
                    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed py-12 text-center">
                      <GitCommitHorizontal className="size-6 text-muted-foreground" aria-hidden />
                      <p className="text-sm font-medium">No {filter.toLowerCase()} yet</p>
                      <button type="button" onClick={() => setFilter("All")} className={cn("h-10 rounded-xl border px-4 text-sm font-medium hover:bg-muted", FOCUS)}>Show everything</button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "Projects" && (
              <ul className="grid gap-4 @3xl:grid-cols-2 @5xl:grid-cols-3">
                {PROJECTS.map((p, i) => {
                  const on = starred.has(p.name);
                  return (
                    <motion.li key={p.name} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: i * 0.05 }} className="group overflow-hidden rounded-2xl border bg-card shadow-card transition-shadow hover:shadow-raised">
                      <div aria-hidden className={cn("relative h-24 bg-gradient-to-br", ART[p.tone])}>
                        <span className="absolute -end-6 -top-6 size-24 rounded-full bg-primary-foreground/15 transition-transform duration-500 group-hover:scale-125" />
                        <span className="absolute bottom-3 start-4 text-xs font-semibold text-primary-foreground/90">{p.progress === 100 ? "Shipped" : `${p.progress}% done`}</span>
                      </div>
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold">{p.name}</h3>
                          <button type="button" aria-pressed={on} aria-label={`${on ? "Unstar" : "Star"} ${p.name}`} onClick={() => setStarred((s) => { const n = new Set(s); if (n.has(p.name)) n.delete(p.name); else n.add(p.name); return n; })} className={cn("-mt-1.5 -me-1.5 flex h-10 items-center gap-1 rounded-xl px-2 text-xs tabular-nums transition-[background-color,transform] hover:bg-muted active:scale-90", FOCUS, on ? "text-foreground" : "text-muted-foreground")}>
                            <motion.span animate={{ scale: on ? [1, 1.4, 1] : 1, rotate: on ? [0, -15, 0] : 0 }} transition={{ duration: 0.35 }}><Star className={cn("size-4", on && "fill-warning text-warning")} aria-hidden /></motion.span>
                            {p.stars + (on ? 1 : 0)}
                          </button>
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.blurb}</p>
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><motion.div initial={{ width: 0 }} animate={{ width: `${p.progress}%` }} transition={{ ...SPRING, delay: 0.2 + i * 0.05 }} className={cn("h-full rounded-full", p.progress === 100 ? "bg-success" : "bg-primary")} /></div>
                        <div className="mt-3 flex flex-wrap gap-1.5">{p.tags.map((t) => <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{t}</span>)}</div>
                      </div>
                    </motion.li>
                  );
                })}
                <li className="flex min-h-40 items-center justify-center rounded-2xl border border-dashed text-muted-foreground">
                  <button type="button" onClick={() => setToast("Project templates opened")} className={cn("flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors hover:bg-muted hover:text-foreground", FOCUS)}><Plus className="size-4" aria-hidden />New project</button>
                </li>
              </ul>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <div role="status" aria-live="polite" className="pointer-events-none sticky bottom-5 z-20 flex justify-center px-4">
        <AnimatePresence>
          {toast && <motion.p key={toast} initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={SPRING} className="flex items-center gap-2 rounded-xl border bg-popover px-4 py-2.5 text-sm font-medium shadow-raised"><Check className="size-4 text-success" aria-hidden />{toast}</motion.p>}
        </AnimatePresence>
      </div>
    </div>
  );
}
