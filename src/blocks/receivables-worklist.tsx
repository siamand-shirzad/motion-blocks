// Receivables worklist: a prioritised collection list. Accounts are ranked by
// a simple score (amount owed and days overdue), each row shows the promised
// payment date as a chip (green while it is in the future, red once broken),
// and "Follow up" opens a dialog to log the outcome of a call, pick a promised
// date from quick chips or a date field and add a note. Logged accounts get
// their new chip and drop in priority. On touch screens a row also swipes open
// to reveal Call and Follow up (swipe toward the inline start; mirrors in RTL).
//
// The dialog is built in: focus moves in, Tab is trapped, Escape closes it,
// page scroll is locked while it is open and focus returns to the trigger.
// Filter pills use aria-pressed. Money is dir="ltr".

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CalendarClock, CircleCheck, MessageSquarePlus, PhoneCall, TriangleAlert, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type WorklistAccount = {
  id: string;
  customer: string;
  contact: string;
  invoices: number;
  amount: number;
  daysOverdue: number;
  /** ISO date (yyyy-mm-dd) the customer promised to pay by. */
  promised?: string;
  lastNote?: string;
};

export type ReceivablesWorklistProps = {
  accounts?: WorklistAccount[];
  currency?: string;
  onLog?: (id: string, log: { outcome: string; promised?: string; note: string }) => void;
  /** How far a swipe must travel before the actions stay open, in px. */
  swipeDistance?: number;
  className?: string;
};

const iso = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const todayIso = () => iso(0);
const pretty = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

const ACCOUNTS: WorklistAccount[] = [
  { id: "a1", customer: "Ridgeway Builders", contact: "Tom Ridgeway", invoices: 2, amount: 12400, daysOverdue: 74, promised: iso(-3), lastNote: "Said cheque is in the post." },
  { id: "a2", customer: "Calder Construction", contact: "Imani Okafor", invoices: 3, amount: 21800, daysOverdue: 38, lastNote: "No answer twice." },
  { id: "a3", customer: "Vale Property Group", contact: "Sean Duffy", invoices: 1, amount: 7900, daysOverdue: 52, promised: iso(2) },
  { id: "a4", customer: "Marlow Interiors", contact: "Hana Lindqvist", invoices: 2, amount: 4300, daysOverdue: 12 },
  { id: "a5", customer: "Tanner & Sons", contact: "Walt Tanner", invoices: 1, amount: 3350, daysOverdue: 96, lastNote: "Disputes delivery of 8 sheets." },
  { id: "a6", customer: "Kestrel Joinery", contact: "Bea Alvarez", invoices: 1, amount: 2650, daysOverdue: 21, promised: iso(6) },
];

const OUTCOMES = ["Promised to pay", "No answer", "Dispute raised", "Asked for a statement"];

const score = (a: WorklistAccount) => {
  const broken = a.promised && a.promised < todayIso();
  const waiting = a.promised && a.promised >= todayIso();
  return Math.log10(a.amount + 1) * 10 + a.daysOverdue * 0.6 + (broken ? 25 : 0) - (waiting ? 40 : 0);
};

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus();
    };
  }, []);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    } else if (e.key === "Tab" && ref.current) {
      const f = [...ref.current.querySelectorAll<HTMLElement>("button,input,select,textarea,[tabindex]:not([tabindex='-1'])")].filter((x) => !x.hasAttribute("disabled"));
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onKeyDown={onKey}>
      <div className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]" onClick={onClose} />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ y: 24, scale: 0.97, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 16, scale: 0.98, opacity: 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
        className="relative w-full max-w-md rounded-2xl border bg-popover p-5 text-popover-foreground shadow-raised"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex size-10 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <X className="size-4" />
          </button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

function FollowUp({ account, onClose, onSave }: { account: WorklistAccount; onClose: () => void; onSave: (log: { outcome: string; promised?: string; note: string }) => void }) {
  const [outcome, setOutcome] = useState(OUTCOMES[0]);
  const [promised, setPromised] = useState(iso(3));
  const [note, setNote] = useState("");
  const wantsDate = outcome === "Promised to pay";
  const chip = "h-9 rounded-full border px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50";
  return (
    <Dialog title={`Follow up: ${account.customer}`} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ outcome, promised: wantsDate ? promised : undefined, note });
        }}
      >
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-xs font-medium text-muted-foreground">Outcome</legend>
          <div className="flex flex-wrap gap-2">
            {OUTCOMES.map((o, i) => (
              <button key={o} type="button" data-autofocus={i === 0 ? "" : undefined} aria-pressed={outcome === o} onClick={() => setOutcome(o)} className={cn(chip, outcome === o ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted")}>
                {o}
              </button>
            ))}
          </div>
        </fieldset>
        <AnimatePresence initial={false}>
          {wantsDate && (
            <motion.fieldset initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="grid gap-2 overflow-hidden">
              <legend className="mb-1 text-xs font-medium text-muted-foreground">Promised date</legend>
              <div className="flex flex-wrap items-center gap-2 p-0.5">
                {[["Tomorrow", 1], ["In 3 days", 3], ["Next week", 7]].map(([l, d]) => (
                  <button key={l as string} type="button" aria-pressed={promised === iso(d as number)} onClick={() => setPromised(iso(d as number))} className={cn(chip, promised === iso(d as number) ? "border-primary bg-accent text-accent-foreground" : "bg-background hover:bg-muted")}>
                    {l as string}
                  </button>
                ))}
                <input type="date" aria-label="Promised date" min={todayIso()} value={promised} onChange={(e) => setPromised(e.target.value)} className="h-9 rounded-lg border bg-background px-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" />
              </div>
            </motion.fieldset>
          )}
        </AnimatePresence>
        <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
          Note
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="What did they say?" className="resize-none rounded-lg border bg-background p-2.5 text-sm font-normal text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50" />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-lg border px-4 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">Cancel</button>
          <button type="submit" className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Save follow-up</button>
        </div>
      </form>
    </Dialog>
  );
}

function Row({ a, rank, money, swipeDistance, onFollow }: { a: WorklistAccount; rank: number; money: (n: number) => string; swipeDistance: number; onFollow: () => void }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLLIElement>(null);
  const [rtl, setRtl] = useState(false);
  useEffect(() => {
    if (box.current) setRtl(getComputedStyle(box.current).direction === "rtl");
  }, []);
  const sign = rtl ? 1 : -1;
  const reveal = 132;
  const broken = a.promised && a.promised < todayIso();
  const tone = a.daysOverdue > 60 ? "bg-destructive/12 text-destructive" : a.daysOverdue > 30 ? "bg-warning/18 text-warning" : "bg-muted text-muted-foreground";
  return (
    <motion.li ref={box} layout={!reduce} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} className="relative overflow-hidden rounded-xl border bg-card">
      <div className={cn("absolute inset-y-0 end-0 flex w-[132px] items-stretch", rtl && "flex-row-reverse")} aria-hidden={!open}>
        <button type="button" tabIndex={open ? 0 : -1} aria-label={`Call ${a.contact}`} className="flex flex-1 flex-col items-center justify-center gap-0.5 bg-success text-[11px] font-medium text-primary-foreground outline-none">
          <PhoneCall className="size-4" /> Call
        </button>
        <button type="button" tabIndex={open ? 0 : -1} onClick={() => { setOpen(false); onFollow(); }} className="flex flex-1 flex-col items-center justify-center gap-0.5 bg-primary text-[11px] font-medium text-primary-foreground outline-none">
          <MessageSquarePlus className="size-4" /> Log
        </button>
      </div>
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={rtl ? { left: 0, right: reveal } : { left: -reveal, right: 0 }}
        dragElastic={0.08}
        animate={{ x: open ? sign * reveal : 0 }}
        transition={{ type: "spring", stiffness: 520, damping: 40 }}
        onDragEnd={(_, info) => setOpen(Math.abs(info.offset.x) > swipeDistance && Math.sign(info.offset.x) === sign)}
        className="relative flex touch-pan-y items-center gap-3 bg-card p-3"
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums text-muted-foreground">{rank}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight">{a.customer}</p>
          <p className="truncate text-xs text-muted-foreground">{a.invoices} invoice{a.invoices === 1 ? "" : "s"} · {a.contact}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", tone)}>{a.daysOverdue} days overdue</span>
            {a.promised ? (
              <span className={cn("flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", broken ? "bg-destructive/12 text-destructive" : "bg-success/15 text-success")}>
                {broken ? <TriangleAlert className="size-3" /> : <CalendarClock className="size-3" />}
                {broken ? "Broken: " : "Promised "}{pretty(a.promised)}
              </span>
            ) : (
              <span className="rounded-full border border-dashed px-2 py-0.5 text-[11px] text-muted-foreground">No promise yet</span>
            )}
          </div>
          {a.lastNote && <p className="mt-1 truncate text-[11px] italic text-muted-foreground">“{a.lastNote}”</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span dir="ltr" className="text-sm font-semibold tabular-nums">{money(a.amount)}</span>
          <button type="button" onClick={onFollow} className="h-10 rounded-lg border px-3 text-xs font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">Follow up</button>
        </div>
      </motion.div>
    </motion.li>
  );
}

export function ReceivablesWorklist({ accounts = ACCOUNTS, currency = "USD", onLog, swipeDistance = 50, className }: ReceivablesWorklistProps) {
  const [list, setList] = useState(accounts);
  const [filter, setFilter] = useState<"all" | "broken" | "none">("all");
  const [editing, setEditing] = useState<WorklistAccount | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);

  const ranked = useMemo(() => {
    const sorted = [...list].sort((a, b) => score(b) - score(a));
    return sorted.filter((a) => (filter === "broken" ? a.promised && a.promised < todayIso() : filter === "none" ? !a.promised : true));
  }, [list, filter]);
  const totalDue = list.reduce((s, a) => s + a.amount, 0);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  const pills: [typeof filter, string][] = [["all", "All"], ["broken", "Broken promises"], ["none", "No promise"]];
  return (
    <div className={cn("relative w-full max-w-xl", className)}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Filter" className="flex flex-wrap gap-1.5">
          {pills.map(([k, l]) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={cn("h-10 rounded-full border px-3.5 text-xs font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50", filter === k ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
              {l}
            </button>
          ))}
        </div>
        <p className="ms-auto text-xs text-muted-foreground">{list.length} accounts · <span dir="ltr" className="font-medium tabular-nums text-foreground">{money(totalDue)}</span></p>
      </div>
      <ul className="grid gap-2">
        <AnimatePresence initial={false} mode="popLayout">
          {ranked.map((a, i) => (
            <Row key={a.id} a={a} rank={i + 1} money={money} swipeDistance={swipeDistance} onFollow={() => setEditing(a)} />
          ))}
        </AnimatePresence>
      </ul>
      {ranked.length === 0 && (
        <p className="flex items-center justify-center gap-2 rounded-xl border border-dashed p-8 text-sm text-muted-foreground">
          <CircleCheck className="size-4 text-success" /> Nothing here. Nice work.
        </p>
      )}
      <AnimatePresence>
        {editing && (
          <FollowUp
            account={editing}
            onClose={() => setEditing(null)}
            onSave={(log) => {
              setList((l) => l.map((a) => (a.id === editing.id ? { ...a, promised: log.promised ?? a.promised, lastNote: log.note || log.outcome } : a)));
              onLog?.(editing.id, log);
              setToast(`Logged for ${editing.customer}`);
              setEditing(null);
            }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {toast && (
          <motion.div role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="pointer-events-none absolute inset-x-0 -bottom-2 mx-auto flex w-fit items-center gap-2 rounded-full border bg-popover px-3.5 py-2 text-xs font-medium shadow-raised">
            <CircleCheck className="size-4 text-success" /> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
