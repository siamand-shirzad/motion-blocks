// Command search screen: a full-screen ⌘K palette. Type to filter actions, projects, docs and
// people with matches highlighted, scope with filter chips, move with ↑ ↓, open with Enter. With
// nothing typed it shows your recent searches (removable) and a few suggested actions.
//
// Type is the gesture: results re-rank as you type after a short "Searching…" beat, groups are
// capped in "All" with a "Show more" row, and a preview follows the highlighted result: a side
// pane at tablet and desktop width, a bottom sheet (drag down or Escape to dismiss) on phones.
// The input is a proper combobox (aria-activedescendant, listbox, options in labelled groups).
// Escape clears the query first. Container queries only (@3xl, @5xl); reduced motion calms springs.

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, Clock, CornerDownLeft, Copy, FileText, Folder, LoaderCircle, Plus, Search, Sparkles, User, X, Zap, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenCommandSearchProps = {
  /** Query typed into the box when the screen first renders. */
  initialQuery?: string;
  /** Results shown per group before "Show more" (All scope only). */
  groupLimit?: number;
  /** Milliseconds of "Searching…" after each keystroke. */
  searchDelay?: number;
  className?: string;
};

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

type Kind = "actions" | "projects" | "docs" | "people";
const KINDS: { key: Kind; label: string; singular: string; icon: LucideIcon }[] = [
  { key: "actions", label: "Actions", singular: "Action", icon: Zap },
  { key: "projects", label: "Projects", singular: "Project", icon: Folder },
  { key: "docs", label: "Docs", singular: "Doc", icon: FileText },
  { key: "people", label: "People", singular: "Person", icon: User },
];
type Item = { id: string; kind: Kind; title: string; path: string; desc: string; keywords: string; meta: [string, string][]; hint?: string };
const ITEMS: Item[] = [
  { id: "a1", kind: "actions", title: "Create new project", path: "Actions", desc: "Start from a blank canvas or pick one of eleven templates, then invite your team.", keywords: "new add start template", meta: [["Shortcut", "C then P"], ["Scope", "Workspace"]], hint: "C P" },
  { id: "a2", kind: "actions", title: "Invite a teammate", path: "Actions", desc: "Send an email invitation with a role. Seats are added automatically on Pro.", keywords: "add member people email", meta: [["Shortcut", "I"], ["Scope", "Team"]], hint: "I" },
  { id: "a3", kind: "actions", title: "Switch to dark theme", path: "Actions", desc: "Toggle between light and dark appearance. Your choice is remembered on this device.", keywords: "appearance mode night color", meta: [["Shortcut", "⇧ D"], ["Scope", "This device"]], hint: "⇧ D" },
  { id: "a4", kind: "actions", title: "Open billing", path: "Settings › Billing", desc: "Plans, invoices and the card on file.", keywords: "plan invoice payment card subscription", meta: [["Scope", "Account"]] },
  { id: "p1", kind: "projects", title: "Atlas design system", path: "Projects › Design", desc: "Tokens, components and motion guidelines used across every product.", keywords: "tokens components library ui", meta: [["Owner", "Maya Chen"], ["Updated", "11 min ago"], ["Status", "Active"]] },
  { id: "p2", kind: "projects", title: "Orbit mobile app", path: "Projects › Mobile", desc: "Native-feeling onboarding and checkout flows for iOS and Android.", keywords: "ios android onboarding checkout", meta: [["Owner", "Lucas Ferreira"], ["Updated", "Yesterday"], ["Status", "In review"]] },
  { id: "p3", kind: "projects", title: "Pulse analytics", path: "Projects › Data", desc: "Dashboards with rolling numbers, live charts and range controls.", keywords: "dashboard chart metrics", meta: [["Owner", "Priya Raman"], ["Updated", "2 days ago"], ["Status", "Active"]] },
  { id: "p4", kind: "projects", title: "Ledger billing", path: "Projects › Payments", desc: "Plans, invoices and a payment form that never feels like a form.", keywords: "payments invoices stripe plans", meta: [["Owner", "Daniel Okoye"], ["Updated", "Dec 12"], ["Status", "Planning"]] },
  { id: "d1", kind: "docs", title: "Getting started", path: "Docs › Basics", desc: "Install the package, add the provider and render your first screen in five minutes.", keywords: "install setup quickstart tutorial", meta: [["Reading time", "5 min"], ["Updated", "Dec 14"]] },
  { id: "d2", kind: "docs", title: "Motion principles", path: "Docs › Guidelines", desc: "Why springs beat easing curves, how long things should take and when to stay still.", keywords: "animation spring easing duration reduced motion", meta: [["Reading time", "8 min"], ["Updated", "Dec 9"]] },
  { id: "d3", kind: "docs", title: "Design tokens reference", path: "Docs › Reference", desc: "Every colour, radius, shadow and spacing token with light and dark values.", keywords: "colors theme variables css", meta: [["Reading time", "12 min"], ["Updated", "Dec 2"]] },
  { id: "d4", kind: "docs", title: "Keyboard shortcuts", path: "Docs › Basics", desc: "Every shortcut in one printable list, grouped by area.", keywords: "hotkeys keys command palette", meta: [["Reading time", "3 min"], ["Updated", "Nov 28"]] },
  { id: "d5", kind: "docs", title: "Accessibility checklist", path: "Docs › Guidelines", desc: "Focus order, contrast, labels and reduced motion, with examples for every component.", keywords: "a11y screen reader wcag focus", meta: [["Reading time", "7 min"], ["Updated", "Nov 21"]] },
  { id: "u1", kind: "people", title: "Maya Chen", path: "Design · Lisbon", desc: "Staff product designer. Leads the Atlas design system.", keywords: "designer atlas", meta: [["Email", "maya@acme.studio"], ["Local time", "11:42"]] },
  { id: "u2", kind: "people", title: "Daniel Okoye", path: "Engineering · Lagos", desc: "Engineering manager for billing and platform.", keywords: "engineer manager billing", meta: [["Email", "daniel@acme.studio"], ["Local time", "11:42"]] },
  { id: "u3", kind: "people", title: "Priya Raman", path: "Data · Bengaluru", desc: "Analytics lead. Owns Pulse and the metrics pipeline.", keywords: "analytics data metrics", meta: [["Email", "priya@acme.studio"], ["Local time", "16:12"]] },
  { id: "u4", kind: "people", title: "Lucas Ferreira", path: "Mobile · Porto", desc: "Senior mobile engineer working on Orbit.", keywords: "ios android mobile engineer", meta: [["Email", "lucas@acme.studio"], ["Local time", "11:42"]] },
];
const RECENT_START = ["design tokens", "invite", "orbit"];
const SUGGESTED = ["a1", "a2", "a3"];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function Highlight({ text, tokens }: { text: string; tokens: string[] }) {
  if (!tokens.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(${tokens.map(esc).join("|")})`, "ig"));
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded-sm bg-primary/15 text-foreground">{p}</mark> : <span key={i}>{p}</span>))}</>;
}
function score(item: Item, tokens: string[]) {
  const t = item.title.toLowerCase();
  const hay = `${t} ${item.keywords} ${item.path.toLowerCase()} ${item.desc.toLowerCase()}`;
  let s = 0;
  for (const k of tokens) {
    if (!hay.includes(k)) return -1;
    s += t.startsWith(k) ? 6 : t.includes(` ${k}`) ? 4 : t.includes(k) ? 3 : item.keywords.includes(k) ? 2 : 1;
  }
  return s;
}

function Avatar({ name }: { name: string }) {
  return <span aria-hidden className="flex size-full items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground">{name.split(" ").map((p) => p[0]).join("")}</span>;
}
function KindIcon({ item, big }: { item: Item; big?: boolean }) {
  const K = KINDS.find((k) => k.key === item.kind)!;
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground", big ? "size-14 rounded-2xl" : "size-9")}>
      {item.kind === "people" ? <Avatar name={item.title} /> : <K.icon className={big ? "size-6" : "size-4"} aria-hidden />}
    </span>
  );
}

function Preview({ item, onOpen, onCopy }: { item: Item; onOpen: () => void; onCopy: () => void }) {
  const K = KINDS.find((k) => k.key === item.kind)!;
  return (
    <div className="flex h-full flex-col">
      <KindIcon item={item} big />
      <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{K.singular}</p>
      <h2 className="mt-1 text-xl font-semibold leading-tight tracking-tight">{item.title}</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">{item.path}</p>
      <p className="mt-4 text-sm leading-relaxed text-foreground/90">{item.desc}</p>
      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
        {item.meta.map(([k, v]) => <div key={k} className="rounded-xl border bg-background p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 truncate font-medium">{v}</dd></div>)}
      </dl>
      <div className="mt-auto flex gap-2 pt-6">
        <button type="button" onClick={onOpen} className={cn("flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground shadow-card transition-transform active:scale-[0.97]", FOCUS)}>Open<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></button>
        <button type="button" onClick={onCopy} aria-label="Copy link" className={cn("flex size-11 items-center justify-center rounded-xl border transition-[background-color,transform] hover:bg-muted active:scale-90", FOCUS)}><Copy className="size-4" aria-hidden /></button>
      </div>
    </div>
  );
}

export function ScreenCommandSearch({ initialQuery = "", groupLimit = 3, searchDelay = 160, className }: ScreenCommandSearchProps) {
  const id = useId();
  const reduce = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [applied, setApplied] = useState(initialQuery);
  const [searching, setSearching] = useState(false);
  const [scope, setScope] = useState<"all" | Kind>("all");
  const [recent, setRecent] = useState(RECENT_START);
  const [active, setActive] = useState(0);
  const [sheet, setSheet] = useState<Item | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (query === applied) return;
    setSearching(true);
    const t = window.setTimeout(() => { setApplied(query); setSearching(false); }, reduce ? 0 : searchDelay);
    return () => window.clearTimeout(t);
  }, [query, applied, searchDelay, reduce]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const tokens = applied.toLowerCase().split(/\s+/).filter(Boolean);
  const hasQuery = tokens.length > 0;

  const matches = useMemo(() => {
    if (!tokens.length) return [];
    return ITEMS.map((i) => ({ i, s: score(i, tokens) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s).map((x) => x.i);
  }, [applied]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = Object.fromEntries(KINDS.map((k) => [k.key, matches.filter((m) => m.kind === k.key).length])) as Record<Kind, number>;

  // Groups shown, in a fixed order, capped in the All scope.
  const groups = useMemo(() => {
    if (!hasQuery) return [{ key: "suggested" as const, label: "Suggested", items: SUGGESTED.map((s) => ITEMS.find((i) => i.id === s)!), more: 0 }];
    return KINDS.filter((k) => scope === "all" || scope === k.key).map((k) => {
      const all = matches.filter((m) => m.kind === k.key);
      const items = scope === "all" ? all.slice(0, groupLimit) : all;
      return { key: k.key, label: k.label, items, more: all.length - items.length };
    }).filter((g) => g.items.length);
  }, [hasQuery, matches, scope, groupLimit]);
  const flat = groups.flatMap((g) => g.items);
  const current = flat[Math.min(active, flat.length - 1)] ?? null;

  useEffect(() => setActive(0), [applied, scope]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const open = (item: Item) => {
    const q = query.trim();
    if (q) setRecent((r) => [q, ...r.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 5));
    setToast(`Opened “${item.title}”`);
    setSheet(null);
  };
  // Phones show the preview as a sheet; wider screens already show it beside the list.
  const narrow = () => (rootRef.current?.offsetWidth ?? 1024) < 768;

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(flat.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Home" && e.ctrlKey) { e.preventDefault(); setActive(0); }
    else if (e.key === "Enter" && current) { e.preventDefault(); open(current); }
    else if (e.key === "Escape") { if (sheet) setSheet(null); else if (query) { e.preventDefault(); setQuery(""); } }
    else if (e.key === "Backspace" && !query && scope !== "all") setScope("all");
  };
  const rootKey = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); inputRef.current?.focus(); inputRef.current?.select(); }
    else if (e.key === "Escape" && sheet) setSheet(null);
  };

  let idx = -1;
  const activeId = current ? `${id}-opt-${current.id}` : undefined;

  return (
    <div ref={rootRef} onKeyDown={rootKey} className={cn("@container relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground", className)}>
      <header className="shrink-0 border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 @3xl:px-8 @3xl:py-4">
          <span className="flex size-6 shrink-0 items-center justify-center text-muted-foreground">
            <AnimatePresence mode="wait" initial={false}>
              {searching ? <motion.span key="l" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}><LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden /></motion.span> : <motion.span key="s" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}><Search className="size-5" aria-hidden /></motion.span>}
            </AnimatePresence>
          </span>
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls={`${id}-list`}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            aria-label="Search everything"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKey}
            placeholder="Search projects, docs, people and actions"
            autoComplete="off"
            spellCheck={false}
            className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground @3xl:text-lg"
          />
          {query && <button type="button" aria-label="Clear search" onClick={() => { setQuery(""); inputRef.current?.focus(); }} className={cn("flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-[background-color,transform] hover:bg-muted active:scale-90", FOCUS)}><X className="size-4" aria-hidden /></button>}
          <kbd className="hidden rounded-md border px-2 py-1 text-xs font-medium text-muted-foreground @3xl:block">{query ? "esc" : "⌘K"}</kbd>
        </div>
        <div className="mx-auto max-w-5xl px-4 pb-3 @3xl:px-8">
          <div role="radiogroup" aria-label="Search scope" className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
            {([{ key: "all", label: "All", count: matches.length }, ...KINDS.map((k) => ({ key: k.key, label: k.label, count: counts[k.key] }))] as { key: "all" | Kind; label: string; count: number }[]).map((c) => (
              <button key={c.key} type="button" role="radio" aria-checked={scope === c.key} onClick={() => { setScope(c.key); inputRef.current?.focus(); }} className={cn("relative flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors", FOCUS, scope === c.key ? "border-transparent text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                {scope === c.key && <motion.span layoutId={`${id}-chip`} transition={SPRING} className="absolute inset-0 rounded-full bg-primary" />}
                <span className="relative">{c.label}</span>
                {hasQuery && <span className={cn("relative text-xs tabular-nums", scope === c.key ? "opacity-80" : "opacity-60")}>{c.count}</span>}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1">
        <main ref={listRef} className="min-h-0 min-w-0 flex-1 overflow-auto px-2 pb-6 @3xl:border-e @3xl:px-4">
          <p role="status" aria-live="polite" className="sr-only">{hasQuery ? `${matches.length} results` : "Recent searches and suggestions"}</p>
          {!hasQuery && recent.length > 0 && (
            <section aria-label="Recent searches" className="px-2 pt-4">
              <div className="mb-1 flex items-center justify-between"><h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Recent</h2><button type="button" onClick={() => setRecent([])} className={cn("h-9 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground", FOCUS)}>Clear</button></div>
              <ul>
                <AnimatePresence initial={false}>
                  {recent.map((r) => (
                    <motion.li key={r} layout={!reduce} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="flex items-center overflow-hidden rounded-xl hover:bg-muted/70">
                      <button type="button" onClick={() => { setQuery(r); inputRef.current?.focus(); }} className={cn("flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-start text-sm", FOCUS)}><Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="truncate">{r}</span></button>
                      <button type="button" aria-label={`Remove “${r}” from recent searches`} onClick={() => setRecent((x) => x.filter((y) => y !== r))} className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground", FOCUS)}><X className="size-3.5" aria-hidden /></button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          )}

          <div id={`${id}-list`} role="listbox" aria-label={hasQuery ? "Results" : "Suggested actions"} className={cn("transition-opacity", searching && "opacity-60")}>
            {groups.map((g) => (
              <div key={g.key} role="group" aria-labelledby={`${id}-g-${g.key}`} className="pt-3">
                <h2 id={`${id}-g-${g.key}`} className="sticky top-0 z-[1] bg-background/95 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur">{g.label}</h2>
                {g.items.map((item) => {
                  idx += 1;
                  const i = idx;
                  const on = i === active;
                  return (
                    <motion.div key={item.id} id={`${id}-opt-${item.id}`} data-index={i} role="option" aria-selected={on} layout={!reduce ? "position" : false} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: Math.min(i, 6) * 0.02 }} onPointerMove={() => active !== i && setActive(i)} onClick={() => { setActive(i); if (narrow()) setSheet(item); else open(item); }} className={cn("relative flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-3 py-2", on && "text-foreground")}>
                      {on && <motion.span layoutId={`${id}-active`} transition={{ type: "spring", stiffness: 600, damping: 42 }} className="absolute inset-0 rounded-xl bg-muted" />}
                      <span className="relative"><KindIcon item={item} /></span>
                      <span className="relative min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium"><Highlight text={item.title} tokens={tokens} /></span>
                        <span className="block truncate text-xs text-muted-foreground">{item.path}</span>
                      </span>
                      {item.hint && <kbd className="relative hidden rounded-md border bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground @md:block">{item.hint}</kbd>}
                      {on && <CornerDownLeft className="relative hidden size-4 shrink-0 text-muted-foreground @3xl:block" aria-hidden />}
                    </motion.div>
                  );
                })}
                {g.more > 0 && <button type="button" onClick={() => { setScope(g.key as Kind); inputRef.current?.focus(); }} className={cn("ms-3 mt-0.5 flex h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-primary hover:bg-primary/10", FOCUS)}><Plus className="size-3.5" aria-hidden />Show {g.more} more {g.label.toLowerCase()}</button>}
              </div>
            ))}
          </div>

          {hasQuery && flat.length === 0 && !searching && (
            <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><Sparkles className="size-5" aria-hidden /></span>
              <p className="text-sm font-semibold">Nothing found for “{applied}”</p>
              <p className="max-w-64 text-xs text-muted-foreground">Check the spelling, try fewer words, or search everything.</p>
              <div className="mt-1 flex gap-2">
                {scope !== "all" && <button type="button" onClick={() => setScope("all")} className={cn("h-10 rounded-xl border px-4 text-sm font-medium hover:bg-muted", FOCUS)}>Search all</button>}
                <button type="button" onClick={() => setQuery("")} className={cn("h-10 rounded-xl border px-4 text-sm font-medium hover:bg-muted", FOCUS)}>Clear</button>
              </div>
            </div>
          )}
        </main>

        <aside aria-label="Preview" className="hidden w-[22rem] shrink-0 p-6 @3xl:block @5xl:w-[26rem]">
          <AnimatePresence mode="wait" initial={false}>
            {current ? (
              <motion.div key={current.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} className="h-full">
                <Preview item={current} onOpen={() => open(current)} onCopy={() => setToast("Link copied")} />
              </motion.div>
            ) : (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">Results preview here</motion.div>
            )}
          </AnimatePresence>
        </aside>
      </div>

      <footer className="hidden shrink-0 border-t bg-card px-8 py-2.5 text-xs text-muted-foreground @3xl:block">
        <div className="mx-auto flex max-w-5xl items-center gap-5">
          <span className="flex items-center gap-1.5"><kbd className="rounded border px-1.5">↑</kbd><kbd className="rounded border px-1.5">↓</kbd>Navigate</span>
          <span className="flex items-center gap-1.5"><kbd className="rounded border px-1.5">↵</kbd>Open</span>
          <span className="flex items-center gap-1.5"><kbd className="rounded border px-1.5">esc</kbd>Clear</span>
          <span className="ms-auto tabular-nums">{hasQuery ? `${matches.length} results` : `${ITEMS.length} items indexed`}</span>
        </div>
      </footer>

      {/* Phone preview sheet */}
      <div className="contents @3xl:hidden">
        <AnimatePresence>
          {sheet && (
            <div className="absolute inset-0 z-30 flex items-end">
              <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSheet(null)} className="absolute inset-0 bg-foreground/40" />
              <motion.div role="dialog" aria-modal="true" aria-label={sheet.title} initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={SPRING} drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(_, info) => { if (info.offset.y > 100 || info.velocity.y > 500) setSheet(null); }} className="relative max-h-[85%] w-full overflow-auto rounded-t-3xl border bg-popover p-5 pb-8 shadow-raised">
                <span aria-hidden className="mx-auto mb-4 block h-1.5 w-10 rounded-full bg-muted-foreground/30" />
                <Preview item={sheet} onOpen={() => open(sheet)} onCopy={() => { setToast("Link copied"); setSheet(null); }} />
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>

      <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-14 z-40 flex justify-center px-4 @3xl:bottom-16">
        <AnimatePresence>
          {toast && <motion.p key={toast} initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={SPRING} className="flex items-center gap-2 rounded-xl border bg-popover px-4 py-2.5 text-sm font-medium shadow-raised"><Check className="size-4 text-success" aria-hidden />{toast}</motion.p>}
        </AnimatePresence>
      </div>
    </div>
  );
}
