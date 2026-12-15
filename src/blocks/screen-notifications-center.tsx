// Notifications centre: an inbox with All / Unread / Mentions tabs, rows you swipe (touch or mouse
// drag) to archive one way and mark read the other, a select mode with a bulk-action bar, an
// undo toast and a calm empty state. At desktop width a preview pane shows the open item; below
// that the row expands in place.
//
// Swipe is the gesture. A row follows the finger, reveals its action underneath, and commits past
// 96px or a quick flick; otherwise it springs back. Swipe direction follows the page direction, so
// archive is always toward the inline end. Everything is also reachable without swiping: hover or
// focus a row for buttons, or press E (archive) and U (read/unread) on a focused row. Container
// queries only (@3xl, @5xl). Toasts and the unread count are polite live regions.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from "motion/react";
import { Archive, AtSign, Bell, Check, CheckCheck, CreditCard, GitPullRequest, Mail, MailOpen, MessageSquare, Rocket, Undo2, UserPlus, X, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenNotificationsCenterProps = {
  /** Pixels a row must travel before a swipe commits. */
  threshold?: number;
  /** Start with every notification archived to show the empty state. */
  empty?: boolean;
  className?: string;
};

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

type Kind = "mention" | "comment" | "invite" | "deploy" | "billing" | "review";
const KIND: Record<Kind, { icon: LucideIcon; tone: string }> = {
  mention: { icon: AtSign, tone: "bg-primary/12 text-primary" },
  comment: { icon: MessageSquare, tone: "bg-accent text-accent-foreground" },
  invite: { icon: UserPlus, tone: "bg-success/12 text-success" },
  deploy: { icon: Rocket, tone: "bg-warning/20 text-foreground" },
  billing: { icon: CreditCard, tone: "bg-destructive/12 text-destructive" },
  review: { icon: GitPullRequest, tone: "bg-muted text-muted-foreground" },
};
type Note = { id: string; kind: Kind; title: string; preview: string; body: string; time: string; unread: boolean };
const NOTES: Note[] = [
  { id: "n1", kind: "mention", title: "Daniel Okoye mentioned you in Atlas roadmap", preview: "@maya can you confirm the token rename lands before 2.5?", body: "Daniel wrote: “@maya can you confirm the token rename lands before 2.5? Design review is Thursday and I'd like the migration guide to be accurate before we share it with the other teams.”", time: "2m", unread: true },
  { id: "n2", kind: "review", title: "Priya Raman requested your review", preview: "Pull request #482: Add focus ring tokens to every input", body: "Priya requested your review on #482. The change adds a shared focus ring token, updates 14 components and includes before and after screenshots for keyboard users.", time: "18m", unread: true },
  { id: "n3", kind: "comment", title: "Lucas Ferreira commented on Onboarding flow", preview: "The empty state copy reads much better now. Shipping it.", body: "Lucas commented: “The empty state copy reads much better now. Shipping it. One small thing: the illustration could use a little more breathing room on narrow phones.”", time: "1h", unread: true },
  { id: "n4", kind: "deploy", title: "Deploy succeeded: pulse-dashboard", preview: "Production, 4m 12s, 0 warnings", body: "pulse-dashboard was deployed to production at 11:04. Build took 4m 12s with no warnings. Lighthouse performance score: 97.", time: "2h", unread: false },
  { id: "n5", kind: "mention", title: "Hannah Berg mentioned you in Billing copy", preview: "@maya what do we call the yearly discount: save or savings?", body: "Hannah wrote: “@maya what do we call the yearly discount: save or savings? Marketing prefers “Save 20%” but I want your read before I update the plan cards.”", time: "3h", unread: false },
  { id: "n6", kind: "invite", title: "You were invited to Harbor docs", preview: "Aiko Tanaka added you as an editor", body: "Aiko Tanaka invited you to collaborate on Harbor docs as an editor. You can accept from the project page.", time: "Yesterday", unread: false },
  { id: "n7", kind: "billing", title: "Payment method expires next month", preview: "Visa ending 4242 expires 08/28", body: "The Visa card ending 4242 expires in August 2028. Update it before your January 14 renewal to avoid any interruption.", time: "Yesterday", unread: true },
  { id: "n8", kind: "comment", title: "Tomás Silva replied to your comment", preview: "Agreed, spring at 420/36 feels right on both platforms.", body: "Tomás replied: “Agreed, spring at 420/36 feels right on both platforms. I'll update the Android spec so they match.”", time: "Dec 14", unread: false },
];

function Digit({ d }: { d: number }) {
  return (
    <span aria-hidden className="relative inline-block h-[1.15em] w-[0.6em] overflow-hidden">
      <motion.span className="absolute inset-x-0 top-0 flex flex-col" initial={false} animate={{ y: `${-d * 10}%` }} transition={{ type: "spring", stiffness: 200, damping: 24 }}>
        {Array.from({ length: 10 }, (_, n) => <span key={n} className="flex h-[1.15em] items-center justify-center">{n}</span>)}
      </motion.span>
    </span>
  );
}

type RowProps = {
  note: Note;
  selecting: boolean;
  selected: boolean;
  open: boolean;
  threshold: number;
  peek: boolean;
  onOpen: () => void;
  onArchive: () => void;
  onToggleRead: () => void;
  onSelect: () => void;
};

function SwipeRow({ note, selecting, selected, open, threshold, peek, onOpen, onArchive, onToggleRead, onSelect }: RowProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLLIElement>(null);
  const x = useMotionValue(0);
  const [dir, setDir] = useState(1);
  const dragged = useRef(false);
  const K = KIND[note.kind];

  useLayoutEffect(() => {
    if (ref.current) setDir(getComputedStyle(ref.current).direction === "rtl" ? -1 : 1);
  }, []);
  useEffect(() => {
    if (!peek || reduce) return;
    const t = window.setTimeout(() => { void animate(x, -34 * dir, { type: "spring", stiffness: 300, damping: 20 }).then(() => animate(x, 0, { type: "spring", stiffness: 300, damping: 26 })); }, 1100);
    return () => window.clearTimeout(t);
  }, [peek, reduce, dir, x]);

  // e < 0: toward the inline end (archive). e > 0: toward the inline start (read / unread).
  const archiveIn = useTransform(x, (v) => Math.min(1, Math.max(0, (-v * dir) / threshold)));
  const readIn = useTransform(x, (v) => Math.min(1, Math.max(0, (v * dir) / threshold)));
  const archiveScale = useTransform(archiveIn, [0, 1], [0.7, 1.1]);
  const readScale = useTransform(readIn, [0, 1], [0.7, 1.1]);

  const end = (_: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    const e = info.offset.x * dir;
    const v = info.velocity.x * dir;
    window.setTimeout(() => (dragged.current = false), 60);
    if (e < -threshold || v < -600) {
      const w = ref.current?.offsetWidth ?? 400;
      void animate(x, -w * dir, { duration: reduce ? 0 : 0.22, ease: "easeIn" }).then(onArchive);
    } else if (e > threshold || v > 600) {
      onToggleRead();
      void animate(x, 0, { type: "spring", stiffness: 500, damping: 34 });
    } else {
      void animate(x, 0, { type: "spring", stiffness: 500, damping: 34 });
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget && (e.target as HTMLElement).tagName === "INPUT") return;
    if (e.key === "e" || e.key === "E") { e.preventDefault(); onArchive(); }
    else if (e.key === "u" || e.key === "U") { e.preventDefault(); onToggleRead(); }
  };

  return (
    <motion.li ref={ref} layout={!reduce ? "position" : false} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="group relative overflow-hidden border-b bg-muted last:border-b-0" onKeyDown={onKey}>
      <motion.div aria-hidden style={{ opacity: readIn }} className="absolute inset-0 flex items-center justify-start bg-primary px-5 text-primary-foreground">
        <motion.span style={{ scale: readScale }} className="flex items-center gap-2 text-xs font-semibold">{note.unread ? <MailOpen className="size-5" /> : <Mail className="size-5" />}{note.unread ? "Read" : "Unread"}</motion.span>
      </motion.div>
      <motion.div aria-hidden style={{ opacity: archiveIn }} className="absolute inset-0 flex items-center justify-end bg-success px-5 text-primary-foreground">
        <motion.span style={{ scale: archiveScale }} className="flex items-center gap-2 text-xs font-semibold">Archive<Archive className="size-5" /></motion.span>
      </motion.div>

      <motion.div
        style={{ x }}
        drag={selecting ? false : "x"}
        dragSnapToOrigin={false}
        dragMomentum={false}
        dragElastic={0.12}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={end}
        className={cn("relative flex touch-pan-y items-stretch bg-card transition-colors", selected && "bg-accent/60", !selecting && "cursor-grab active:cursor-grabbing")}
      >
        {selecting && (
          <label className="flex w-12 shrink-0 items-center justify-center">
            <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Select: ${note.title}`} className="peer sr-only" />
            <span className={cn("flex size-6 items-center justify-center rounded-md border-2 transition-colors peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50", selected ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{selected && <Check className="size-4" aria-hidden />}</span>
          </label>
        )}
        <button type="button" aria-expanded={open} onClick={() => { if (dragged.current) return; if (selecting) onSelect(); else onOpen(); }} className={cn("flex min-h-[4.5rem] min-w-0 flex-1 items-start gap-3 py-3 text-start", selecting ? "pe-3" : "px-4 @3xl:px-5", FOCUS, "focus-visible:ring-inset")}>
          <span className={cn("relative mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full", K.tone)}>
            <K.icon className="size-[18px]" aria-hidden />
            {note.unread && <span className="absolute -end-0.5 -top-0.5 size-3 rounded-full border-2 border-card bg-primary"><span className="sr-only">Unread</span></span>}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-3"><span className={cn("truncate text-sm", note.unread ? "font-semibold" : "font-medium")}>{note.title}</span><time className="shrink-0 text-xs text-muted-foreground">{note.time}</time></span>
            <span className="mt-0.5 line-clamp-1 block text-sm text-muted-foreground">{note.preview}</span>
            <AnimatePresence initial={false}>
              {open && (
                <motion.span initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING} className="block overflow-hidden @5xl:hidden">
                  <span className="mt-2 block rounded-xl bg-muted/70 p-3 text-sm leading-relaxed text-foreground/90">{note.body}</span>
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        </button>
        {!selecting && (
          <div className="pointer-events-none absolute end-3 top-3 flex gap-1 opacity-0 transition-opacity @3xl:group-hover:pointer-events-auto @3xl:group-hover:opacity-100 group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:opacity-100">
            <button type="button" aria-label={note.unread ? "Mark as read" : "Mark as unread"} onClick={onToggleRead} className={cn("flex size-10 items-center justify-center rounded-xl border bg-card shadow-card transition-transform hover:bg-muted active:scale-90", FOCUS)}>{note.unread ? <MailOpen className="size-4" aria-hidden /> : <Mail className="size-4" aria-hidden />}</button>
            <button type="button" aria-label="Archive" onClick={onArchive} className={cn("flex size-10 items-center justify-center rounded-xl border bg-card shadow-card transition-transform hover:bg-muted active:scale-90", FOCUS)}><Archive className="size-4" aria-hidden /></button>
          </div>
        )}
      </motion.div>
    </motion.li>
  );
}

export function ScreenNotificationsCenter({ threshold = 96, empty = false, className }: ScreenNotificationsCenterProps) {
  const reduce = useReducedMotion();
  const [notes, setNotes] = useState<Note[]>(NOTES);
  const [archived, setArchived] = useState<Set<string>>(new Set(empty ? NOTES.map((n) => n.id) : []));
  const [tab, setTab] = useState<"All" | "Unread" | "Mentions">("All");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.undo ? 5000 : 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  const live = notes.filter((n) => !archived.has(n.id));
  const unread = live.filter((n) => n.unread).length;
  const tabs = { All: live.length, Unread: unread, Mentions: live.filter((n) => n.kind === "mention").length };
  const rows = useMemo(() => live.filter((n) => (tab === "All" ? true : tab === "Unread" ? n.unread : n.kind === "mention")), [live, tab]);
  const openNote = notes.find((n) => n.id === openId && !archived.has(n.id)) ?? null;
  const firstUnread = rows.find((n) => n.unread)?.id;

  const archive = (ids: string[]) => {
    setArchived((a) => new Set([...a, ...ids]));
    setSelected(new Set());
    if (openId && ids.includes(openId)) setOpenId(null);
    setToast({ text: `${ids.length} ${ids.length === 1 ? "notification" : "notifications"} archived`, undo: () => { setArchived((a) => { const n = new Set(a); ids.forEach((i) => n.delete(i)); return n; }); setToast(null); } });
  };
  const setRead = (ids: string[], read: boolean) => setNotes((ns) => ns.map((n) => (ids.includes(n.id) ? { ...n, unread: !read } : n)));
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const exitSelect = () => { setSelecting(false); setSelected(new Set()); };

  const unreadText = String(unread);
  return (
    <div className={cn("@container relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground", className)}>
      <header className="flex shrink-0 items-center gap-2 border-b px-4 py-3 @3xl:px-8 @3xl:py-4">
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">Inbox
            <span aria-live="polite" className={cn("flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums", unread ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
              <span className="sr-only">{unread} unread</span>
              <span dir="ltr" className="inline-flex" aria-hidden>{[...unreadText].map((c, i) => <Digit key={unreadText.length - i} d={Number(c)} />)}</span>
            </span>
          </h1>
          <p className="hidden text-xs text-muted-foreground @md:block">Swipe a row, or press E to archive and U to toggle read.</p>
        </div>
        <button type="button" onClick={() => { setRead(live.map((n) => n.id), true); setToast({ text: "Everything marked as read" }); }} disabled={unread === 0} className={cn("flex h-10 items-center gap-1.5 rounded-xl border bg-card px-3 text-sm font-medium transition-[background-color,transform,opacity] hover:bg-muted active:scale-95 disabled:opacity-40", FOCUS)}><CheckCheck className="size-4" aria-hidden /><span className="hidden @md:inline">Mark all read</span></button>
        <button type="button" aria-pressed={selecting} onClick={() => (selecting ? exitSelect() : setSelecting(true))} className={cn("h-10 rounded-xl px-3 text-sm font-medium transition-[background-color,transform] active:scale-95", FOCUS, selecting ? "bg-primary text-primary-foreground" : "border bg-card hover:bg-muted")}>{selecting ? "Done" : "Select"}</button>
      </header>

      <div className="shrink-0 border-b px-2 @3xl:px-6">
        <div role="tablist" aria-label="Filter notifications" className="flex">
          {(["All", "Unread", "Mentions"] as const).map((t) => (
            <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("relative flex h-12 flex-1 items-center justify-center gap-2 px-4 text-sm font-medium transition-colors @3xl:flex-none", FOCUS, tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
              {t}<span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">{tabs[t]}</span>
              {tab === t && <motion.span layoutId="notif-tab" transition={SPRING} className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary" />}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <main className={cn("min-h-0 min-w-0 flex-1 overflow-auto", selecting && "pb-24")}>
          {rows.length > 0 ? (
            <ul aria-label={`${tab} notifications`} className="mx-auto max-w-3xl @3xl:my-6 @3xl:overflow-hidden @3xl:rounded-2xl @3xl:border @3xl:bg-card @3xl:shadow-card">
              <AnimatePresence initial={false}>
                {rows.map((n) => (
                  <SwipeRow key={n.id} note={n} selecting={selecting} selected={selected.has(n.id)} open={openId === n.id} threshold={threshold} peek={n.id === firstUnread && tab === "All" && !selecting}
                    onOpen={() => { setOpenId((o) => (o === n.id ? null : n.id)); if (n.unread) setRead([n.id], true); }}
                    onArchive={() => archive([n.id])}
                    onToggleRead={() => setRead([n.id], n.unread)}
                    onSelect={() => toggle(n.id)} />
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <div className="flex h-full min-h-72 flex-col items-center justify-center gap-3 px-6 text-center">
              <motion.svg initial={reduce ? false : { scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING} viewBox="0 0 120 96" className="h-24 w-32" aria-hidden>
                <rect x="14" y="30" width="92" height="56" rx="14" className="fill-muted" />
                <path d="M14 56h28l6 10h24l6-10h28" fill="none" strokeWidth="3" strokeLinejoin="round" style={{ stroke: "var(--border)" }} />
                <motion.circle initial={{ cy: 40 }} animate={{ cy: [40, 14, 20] }} transition={{ duration: 0.8, delay: 0.2 }} cx="60" r="9" style={{ fill: "var(--success)" }} />
                <motion.path initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.7, duration: 0.3 }} d="M55 20l4 4 7-8" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--primary-foreground)" }} />
              </motion.svg>
              <p className="text-base font-semibold">{tab === "All" ? "You're all caught up" : tab === "Unread" ? "Nothing unread" : "No mentions"}</p>
              <p className="max-w-64 text-sm text-muted-foreground">{tab === "All" ? "New notifications will land here. Enjoy the quiet." : "Switch tabs to see everything else in your inbox."}</p>
              {archived.size > 0 && <button type="button" onClick={() => setArchived(new Set())} className={cn("mt-1 flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-[background-color,transform] hover:bg-muted active:scale-95", FOCUS)}><Undo2 className="size-4" aria-hidden />Restore archived</button>}
            </div>
          )}
        </main>

        <aside aria-label="Preview" className="hidden w-96 shrink-0 border-s bg-card @5xl:block">
          <AnimatePresence mode="wait" initial={false}>
            {openNote ? (
              <motion.div key={openNote.id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={SPRING} className="flex h-full flex-col p-6">
                <span className={cn("flex size-12 items-center justify-center rounded-2xl", KIND[openNote.kind].tone)}>{(() => { const I = KIND[openNote.kind].icon; return <I className="size-6" aria-hidden />; })()}</span>
                <h2 className="mt-4 text-lg font-semibold leading-snug">{openNote.title}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{openNote.time} ago</p>
                <p className="mt-4 text-sm leading-relaxed text-foreground/90">{openNote.body}</p>
                <div className="mt-auto flex gap-2 pt-6">
                  <button type="button" onClick={() => archive([openNote.id])} className={cn("flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground shadow-card active:scale-[0.97]", FOCUS)}><Archive className="size-4" aria-hidden />Archive</button>
                  <button type="button" onClick={() => setRead([openNote.id], false)} className={cn("flex h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium hover:bg-muted active:scale-[0.97]", FOCUS)}><Mail className="size-4" aria-hidden />Unread</button>
                </div>
              </motion.div>
            ) : (
              <motion.div key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
                <Bell className="size-6" aria-hidden /><p className="text-sm">Select a notification to preview it.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      </div>

      <AnimatePresence>
        {selecting && (
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={SPRING} role="toolbar" aria-label="Bulk actions" className="absolute inset-x-3 bottom-4 z-20 mx-auto flex max-w-xl items-center gap-1 rounded-2xl border bg-popover p-1.5 shadow-raised">
            <label className="flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium">
              <input type="checkbox" checked={selected.size > 0 && selected.size === rows.length} ref={(el) => { if (el) el.indeterminate = selected.size > 0 && selected.size < rows.length; }} onChange={() => setSelected(selected.size === rows.length ? new Set() : new Set(rows.map((r) => r.id)))} aria-label="Select all" className="size-4 accent-[var(--primary)]" />
              <span className="tabular-nums">{selected.size} selected</span>
            </label>
            <div className="ms-auto flex gap-1">
              <button type="button" disabled={!selected.size} onClick={() => { setRead([...selected], true); setSelected(new Set()); }} className={cn("flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium hover:bg-muted active:scale-95 disabled:opacity-40", FOCUS)}><MailOpen className="size-4" aria-hidden /><span className="hidden @md:inline">Mark read</span></button>
              <button type="button" disabled={!selected.size} onClick={() => archive([...selected])} className={cn("flex h-11 items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground active:scale-95 disabled:opacity-40", FOCUS)}><Archive className="size-4" aria-hidden /><span className="hidden @md:inline">Archive</span></button>
              <button type="button" aria-label="Exit select mode" onClick={exitSelect} className={cn("flex size-11 items-center justify-center rounded-xl hover:bg-muted active:scale-95", FOCUS)}><X className="size-4" aria-hidden /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div role="status" aria-live="polite" className={cn("pointer-events-none absolute inset-x-0 z-30 flex justify-center px-4", selecting ? "bottom-24" : "bottom-5")}>
        <AnimatePresence>
          {toast && (
            <motion.div key={toast.text} initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={SPRING} className="pointer-events-auto flex items-center gap-2 rounded-xl border bg-popover py-1.5 ps-4 pe-1.5 text-sm font-medium shadow-raised">
              <Check className="size-4 text-success" aria-hidden />{toast.text}
              {toast.undo ? <button type="button" onClick={toast.undo} className={cn("flex h-10 items-center gap-1.5 rounded-lg px-3 text-primary hover:bg-muted", FOCUS)}><Undo2 className="size-4" aria-hidden />Undo</button> : <span className="pe-2" />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
