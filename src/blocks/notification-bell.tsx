// Notification bell: the header bell with an unread badge and a popover
// inbox. When a new notification arrives the bell gives a short ring and the
// badge pops to its new count. Pressing the bell opens a panel with All /
// Unread tabs, items with a kind icon, a relative time and an unread dot;
// pressing an item marks it read (the dot fades) and hovering shows a dismiss
// button that collapses the row away. "Mark all as read" fades every dot
// out, and an empty inbox shows "You're all caught up".
// Accessibility: the bell is a button whose label includes the unread count;
// the panel is a non-modal dialog that takes focus, closes on Escape (focus
// returns to the bell), on outside press, or when focus leaves it. New
// arrivals are announced in a polite live region. The panel is fixed-
// positioned so headers with overflow never clip it.

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { AtSign, Bell, CheckCheck, CircleCheck, Package, Truck, Wallet, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type Notice = { id: string; kind: "payment" | "stock" | "delivery" | "mention"; title: string; body?: string; at: number; read?: boolean };

export type NotificationBellProps = {
  value?: Notice[];
  defaultValue?: Notice[];
  onChange?: (notices: Notice[]) => void;
  onOpenNotice?: (notice: Notice) => void;
  /** Ring the bell when the unread count rises. */
  ring?: boolean;
  /** Badge spring overshoot, 0–100. */
  bounce?: number;
  /** Show a dot instead of a number. */
  dotOnly?: boolean;
  className?: string;
};

const KIND = {
  payment: { icon: Wallet, tone: "var(--success)" },
  stock: { icon: Package, tone: "var(--warning)" },
  delivery: { icon: Truck, tone: "var(--chart-2)" },
  mention: { icon: AtSign, tone: "var(--primary)" },
} as const;

const min = 60000;
export const sampleNotices = (now = Date.now()): Notice[] => [
  { id: "n1", kind: "payment", title: "Payment received from Harbor Interiors", body: "$3,215.50 against INV-2047", at: now - 4 * min },
  { id: "n2", kind: "mention", title: "Maya mentioned you on Q-1042", body: "“Can we hold this price until Friday?”", at: now - 38 * min },
  { id: "n3", kind: "stock", title: "Metal stud C-50 is running low", body: "42 pieces left, reorder point is 100", at: now - 3 * 60 * min },
  { id: "n4", kind: "delivery", title: "GI-0871 was handed over", body: "Signed by J. Ramirez at 2:14 PM", at: now - 26 * 60 * min, read: true },
];

const ago = (t: number) => {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 45) return "just now";
  const rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto", style: "short" });
  if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
  return rtf.format(-Math.round(s / 86400), "day");
};

export function NotificationBell({ value: controlled, defaultValue, onChange, onOpenNotice, ring = true, bounce = 45, dotOnly = false, className }: NotificationBellProps) {
  const [inner, setInner] = useState<Notice[]>(() => defaultValue ?? sampleNotices());
  const list = controlled ?? inner;
  const update = (next: Notice[]) => {
    setInner(next);
    onChange?.(next);
  };
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [pos, setPos] = useState<CSSProperties>({});
  const [announce, setAnnounce] = useState("");
  const [, tick] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [bell, animate] = useAnimate<HTMLSpanElement>();
  const id = useId();
  const unread = list.filter((n) => !n.read).length;
  const prevUnread = useRef(unread);

  // Ring when something new arrives.
  useEffect(() => {
    if (unread > prevUnread.current) {
      const newest = [...list].sort((a, b) => b.at - a.at)[0];
      if (newest) setAnnounce(`New notification: ${newest.title}`);
      if (ring && bell.current) animate(bell.current, { rotate: [0, 16, -13, 9, -6, 3, 0] }, { duration: 0.7, ease: "easeInOut" });
    }
    prevUnread.current = unread;
  }, [unread, list, ring, animate, bell]);

  // Relative times stay fresh while open.
  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => tick((n) => n + 1), 30000);
    return () => window.clearInterval(t);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !btn.current || !panel.current) return;
    const r = btn.current.getBoundingClientRect();
    const w = panel.current.offsetWidth, h = panel.current.offsetHeight;
    const rtl = getComputedStyle(btn.current).direction === "rtl";
    const left = Math.min(Math.max(8, rtl ? r.left : r.right - w), window.innerWidth - w - 8);
    const below = r.bottom + 8 + h < window.innerHeight || r.top < h;
    setPos({ left, top: below ? r.bottom + 8 : r.top - 8 - h, transformOrigin: `${rtl ? "left" : "right"} ${below ? "top" : "bottom"}` });
    panel.current.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!panel.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    const onScroll = (e: Event) => {
      if (!panel.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  const shown = [...list].sort((a, b) => b.at - a.at).filter((n) => tab === "all" || !n.read);
  const markAll = () => update(list.map((n) => ({ ...n, read: true })));

  return (
    <div className={cn("relative inline-flex", className)}>
      <p className="sr-only" aria-live="polite">{announce}</p>
      <button
        ref={btn}
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className={cn("relative grid size-10 place-items-center rounded-xl border bg-card text-foreground shadow-card outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50", open && "bg-muted")}
      >
        <span ref={bell} className="inline-flex origin-[50%_2px]">
          <Bell className="size-[18px]" />
        </span>
        <AnimatePresence>
          {unread > 0 && (
            <motion.span
              key={dotOnly ? "dot" : unread}
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.3, opacity: 0 }}
              transition={{ type: "spring", stiffness: 700, damping: 26 - bounce * 0.14 }}
              aria-hidden
              className={cn(
                "absolute grid place-items-center rounded-full bg-destructive font-semibold tabular-nums text-primary-foreground ring-2 ring-card",
                dotOnly ? "end-2 top-2 size-2" : "-end-1.5 -top-1.5 h-5 min-w-5 px-1 text-[11px]",
              )}
            >
              {!dotOnly && (unread > 99 ? "99+" : unread)}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={panel}
            id={id}
            role="dialog"
            aria-label="Notifications"
            tabIndex={-1}
            style={{ position: "fixed", ...pos }}
            initial={{ opacity: 0, scale: 0.95, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 520, damping: 36 }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                setOpen(false);
                btn.current?.focus();
              }
            }}
            onBlur={(e) => {
              if (e.relatedTarget && !panel.current?.contains(e.relatedTarget as Node) && e.relatedTarget !== btn.current) setOpen(false);
            }}
            className="z-50 flex max-h-[26rem] w-[22rem] max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-raised outline-none"
          >
            <header className="flex items-center gap-2 px-4 pb-2 pt-3">
              <h2 className="text-sm font-semibold">Notifications</h2>
              <button type="button" onClick={markAll} disabled={!unread} className="ms-auto inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-primary hover:bg-primary/10 disabled:text-muted-foreground disabled:opacity-60 disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <CheckCheck className="size-3.5" /> Mark all as read
              </button>
            </header>
            <div role="tablist" aria-label="Filter" className="flex gap-1 border-b px-3">
              {(["all", "unread"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={cn("relative h-9 px-2 text-xs font-medium capitalize outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  {t}
                  {t === "unread" && unread > 0 && <span className="ms-1.5 rounded-full bg-primary/12 px-1.5 text-[10px] tabular-nums text-primary">{unread}</span>}
                  {tab === t && <motion.span layoutId={`${id}-tab`} className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-primary" transition={{ type: "spring", stiffness: 600, damping: 40 }} />}
                </button>
              ))}
            </div>
            <ul role="list" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
              <AnimatePresence initial={false} mode="popLayout">
                {shown.map((n) => {
                  const k = KIND[n.kind];
                  const Icon = k.icon;
                  return (
                    <motion.li
                      key={n.id}
                      layout
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 24, transition: { duration: 0.16 } }}
                      transition={{ type: "spring", stiffness: 500, damping: 40 }}
                      className="group relative"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          update(list.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                          onOpenNotice?.(n);
                        }}
                        className={cn("flex w-full gap-3 rounded-xl p-2.5 pe-9 text-start outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50", !n.read && "bg-primary/[0.04]")}
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in oklab, ${k.tone} 15%, transparent)`, color: `color-mix(in oklab, ${k.tone} 75%, var(--foreground))` }}>
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cn("block text-sm leading-snug", n.read ? "text-foreground/80" : "font-medium")}>{n.title}</span>
                          {n.body && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{n.body}</span>}
                          <span className="mt-1 block text-[11px] text-muted-foreground">{ago(n.at)}</span>
                        </span>
                        <motion.span aria-label={n.read ? undefined : "Unread"} animate={{ scale: n.read ? 0 : 1, opacity: n.read ? 0 : 1 }} className="absolute end-3.5 top-4 size-2 rounded-full bg-primary" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Dismiss: ${n.title}`}
                        onClick={() => update(list.filter((x) => x.id !== n.id))}
                        className="absolute bottom-2 end-1.5 grid size-8 place-items-center rounded-lg text-muted-foreground opacity-0 transition-opacity hover:bg-background hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 group-hover:opacity-100"
                      >
                        <X className="size-3.5" />
                      </button>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
              {shown.length === 0 && (
                <li className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                  <motion.span initial={{ scale: 0.5, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 400, damping: 14 }} className="grid size-11 place-items-center rounded-full bg-success/12 text-success">
                    <CircleCheck className="size-5" />
                  </motion.span>
                  <p className="text-sm font-medium">You’re all caught up</p>
                  <p className="text-xs text-muted-foreground">New activity will show up here.</p>
                </li>
              )}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
