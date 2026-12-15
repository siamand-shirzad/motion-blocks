// Cheque board: post-dated cheques as a four-column board (In hand, Deposited,
// Cleared, Bounced). Drag a card to another column to change its status. The
// column under the pointer lights up; releasing outside any column puts the card
// back. Every move has rules, and the rules talk back:
//   - In hand can only go to Deposited (a cheque must reach the bank first),
//   - Bounced asks for a reason before it is recorded,
//   - taking a Cleared cheque back out asks for confirmation, because the
//     money has already been counted.
// Keyboard and touch: every card has a "Move" menu button, and Alt + ← / →
// on a focused card moves it one column. Guard dialogs trap focus, close on
// Escape and restore focus. Amounts are dir="ltr".

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeftRight, Ban, Banknote, CircleCheck, GripVertical, Landmark, TriangleAlert, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type ChequeStatus = "inhand" | "deposited" | "cleared" | "bounced";
export type Cheque = { id: string; number: string; payer: string; bank: string; amount: number; due: string; status: ChequeStatus; note?: string };

export type ChequeBoardProps = {
  cheques?: Cheque[];
  currency?: string;
  onMove?: (id: string, to: ChequeStatus, reason?: string) => void;
  className?: string;
};

const COLUMNS: { key: ChequeStatus; label: string; icon: typeof Banknote; dot: string }[] = [
  { key: "inhand", label: "In hand", icon: Banknote, dot: "bg-chart-1" },
  { key: "deposited", label: "Deposited", icon: Landmark, dot: "bg-warning" },
  { key: "cleared", label: "Cleared", icon: CircleCheck, dot: "bg-success" },
  { key: "bounced", label: "Bounced", icon: Ban, dot: "bg-destructive" },
];

const CHEQUES: Cheque[] = [
  { id: "c1", number: "004821", payer: "Halden & Moore", bank: "Barclays", amount: 5400, due: "Dec 20", status: "inhand" },
  { id: "c2", number: "117305", payer: "Calder Construction", bank: "Lloyds", amount: 12800, due: "Dec 28", status: "inhand" },
  { id: "c3", number: "009112", payer: "Orchard Homes", bank: "NatWest", amount: 3150, due: "Dec 12", status: "deposited" },
  { id: "c4", number: "552019", payer: "Marlow Interiors", bank: "HSBC", amount: 2260, due: "Dec 08", status: "cleared" },
  { id: "c5", number: "330774", payer: "Tanner & Sons", bank: "Santander", amount: 4100, due: "Nov 30", status: "bounced", note: "Insufficient funds" },
];

type Pending = { cheque: Cheque; to: ChequeStatus; kind: "bounce" | "uncleared" };

function Confirm({ pending, onCancel, onConfirm }: { pending: Pending; onCancel: () => void; onConfirm: (reason?: string) => void }) {
  const [reason, setReason] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const bounce = pending.kind === "bounce";
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.querySelector<HTMLElement>(bounce ? "textarea" : "button[data-confirm]")?.focus();
    return () => {
      document.body.style.overflow = prev;
      prevFocus?.focus();
    };
  }, [bounce]);
  const canGo = !bounce || reason.trim().length > 2;
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onCancel();
        } else if (e.key === "Tab" && ref.current) {
          const f = [...ref.current.querySelectorAll<HTMLElement>("button,textarea")].filter((x) => !x.hasAttribute("disabled"));
          if (e.shiftKey && document.activeElement === f[0]) {
            e.preventDefault();
            f[f.length - 1].focus();
          } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
            e.preventDefault();
            f[0].focus();
          }
        }
      }}
    >
      <div className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]" onClick={onCancel} />
      <motion.div ref={ref} role="alertdialog" aria-modal="true" aria-label={bounce ? "Record bounced cheque" : "Take back a cleared cheque"} initial={{ scale: 0.95, y: 12, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} transition={{ type: "spring", stiffness: 450, damping: 34 }} className="relative w-full max-w-sm rounded-2xl border bg-popover p-5 shadow-raised">
        <div className="flex items-start gap-3">
          <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", bounce ? "bg-destructive/12 text-destructive" : "bg-warning/18 text-warning")}>
            <TriangleAlert className="size-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold">{bounce ? `Mark cheque ${pending.cheque.number} as bounced?` : `Move cleared cheque ${pending.cheque.number} back?`}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {bounce ? "The invoice it paid will reopen. Say why it bounced so the next person knows." : "The money was already counted as received. Moving it back reverses that entry."}
            </p>
          </div>
        </div>
        {bounce && (
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} aria-label="Reason" placeholder="Reason, e.g. Insufficient funds" className="mt-3 w-full resize-none rounded-lg border bg-background p-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50" />
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="h-10 rounded-lg border px-4 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">Cancel</button>
          <button type="button" data-confirm disabled={!canGo} onClick={() => onConfirm(bounce ? reason.trim() : undefined)} className={cn("h-10 rounded-lg px-4 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40", bounce ? "bg-destructive text-primary-foreground" : "bg-primary text-primary-foreground")}>
            {bounce ? "Record bounce" : "Move back"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function ChequeBoard({ cheques = CHEQUES, currency = "GBP", onMove, className }: ChequeBoardProps) {
  const [items, setItems] = useState(cheques);
  const [over, setOver] = useState<ChequeStatus | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const cols = useRef<Partial<Record<ChequeStatus, HTMLElement | null>>>({});
  const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [notice]);

  const apply = (c: Cheque, to: ChequeStatus, reason?: string) => {
    setItems((l) => l.map((x) => (x.id === c.id ? { ...x, status: to, note: reason ?? (to === "bounced" ? x.note : undefined) } : x)));
    onMove?.(c.id, to, reason);
  };
  const request = (c: Cheque, to: ChequeStatus) => {
    if (c.status === to) return;
    if (c.status === "inhand" && to !== "deposited") return setNotice({ id: Date.now(), text: "Deposit the cheque at the bank first." });
    if (to === "bounced") return setPending({ cheque: c, to, kind: "bounce" });
    if (c.status === "cleared") return setPending({ cheque: c, to, kind: "uncleared" });
    apply(c, to);
  };
  const columnAt = (x: number, y: number): ChequeStatus | null => {
    for (const col of COLUMNS) {
      const r = cols.current[col.key]?.getBoundingClientRect();
      if (r && x >= r.left && x <= r.right && y >= r.top - 40 && y <= r.bottom + 40) return col.key;
    }
    return null;
  };
  const totals = useMemo(() => Object.fromEntries(COLUMNS.map((c) => [c.key, items.filter((i) => i.status === c.key).reduce((a, i) => a + i.amount, 0)])), [items]);
  const step = (c: Cheque, dir: -1 | 1) => {
    const idx = COLUMNS.findIndex((x) => x.key === c.status) + dir;
    if (idx >= 0 && idx < COLUMNS.length) request(c, COLUMNS[idx].key);
  };

  return (
    <div className={cn("relative w-full", className)}>
      <div className="grid grid-cols-[repeat(4,minmax(11.5rem,1fr))] gap-3 overflow-x-auto pb-2">
        {COLUMNS.map((col) => {
          const list = items.filter((i) => i.status === col.key);
          const Icon = col.icon;
          return (
            <section
              key={col.key}
              ref={(el) => {
                cols.current[col.key] = el;
              }}
              aria-label={col.label}
              className={cn("flex min-h-64 flex-col rounded-2xl border bg-muted/50 p-2 transition-colors", over === col.key && "border-primary bg-accent/70")}
            >
              <header className="flex items-center gap-2 px-1.5 pb-2 pt-1">
                <span className={cn("size-2 rounded-full", col.dot)} />
                <h3 className="flex items-center gap-1.5 text-sm font-semibold"><Icon className="size-3.5 text-muted-foreground" />{col.label}</h3>
                <span className="ms-auto rounded-full bg-background px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">{list.length}</span>
              </header>
              <p dir="ltr" className="px-2 pb-2 text-start text-xs tabular-nums text-muted-foreground">{money(totals[col.key])}</p>
              <ul className="grid flex-1 content-start gap-2">
                {list.map((c) => (
                  <motion.li
                    key={c.id}
                    layout
                    layoutId={c.id}
                    drag
                    dragSnapToOrigin
                    dragElastic={0.2}
                    dragMomentum={false}
                    whileDrag={{ scale: 1.04, rotate: 1.5, zIndex: 40, boxShadow: "0 16px 30px -12px oklch(0 0 0 / 0.35)", cursor: "grabbing" }}
                    onDrag={(_, info) => setOver(columnAt(info.point.x - window.scrollX, info.point.y - window.scrollY))}
                    onDragEnd={(_, info) => {
                      const to = columnAt(info.point.x - window.scrollX, info.point.y - window.scrollY);
                      setOver(null);
                      if (to) request(c, to);
                    }}
                    tabIndex={0}
                    aria-label={`Cheque ${c.number} from ${c.payer}, ${money(c.amount)}, ${col.label}. Alt plus left or right arrow moves it.`}
                    onKeyDown={(e) => {
                      if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
                        e.preventDefault();
                        const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
                        step(c, (e.key === "ArrowRight") !== rtl ? 1 : -1);
                      }
                    }}
                    className="relative cursor-grab touch-none list-none rounded-xl border bg-card p-3 shadow-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <div className="flex items-start gap-1.5">
                      <GripVertical className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold leading-tight">{c.payer}</p>
                        <p className="text-[11px] text-muted-foreground">#{c.number} · {c.bank}</p>
                      </div>
                      <div className="relative">
                        <button type="button" aria-label={`Move cheque ${c.number}`} aria-haspopup="menu" aria-expanded={menu === c.id} onPointerDown={(e) => e.stopPropagation()} onClick={() => setMenu(menu === c.id ? null : c.id)} className="-m-1 flex size-10 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
                          <ArrowLeftRight className="size-4" />
                        </button>
                        <AnimatePresence>
                          {menu === c.id && (
                            <motion.div role="menu" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === "Escape" && setMenu(null)} className="absolute end-0 top-full z-30 mt-1 w-36 origin-top-right rounded-xl border bg-popover p-1 shadow-raised">
                              {COLUMNS.filter((x) => x.key !== c.status).map((x, i) => (
                                <button key={x.key} role="menuitem" autoFocus={i === 0} type="button" onClick={() => { setMenu(null); request(c, x.key); }} className="flex h-10 w-full items-center gap-2 rounded-lg px-2 text-start text-sm outline-none hover:bg-muted focus-visible:bg-muted">
                                  <span className={cn("size-2 rounded-full", x.dot)} /> {x.label}
                                </button>
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                    <div className="mt-2 flex items-end justify-between gap-2 ps-5">
                      <span dir="ltr" className="text-base font-semibold tabular-nums">{money(c.amount)}</span>
                      <span className="text-[11px] text-muted-foreground">Due {c.due}</span>
                    </div>
                    {c.note && <p className="mt-1.5 ps-5 text-[11px] text-destructive">{c.note}</p>}
                  </motion.li>
                ))}
              </ul>
              {list.length === 0 && <p className="m-auto pb-6 text-xs text-muted-foreground">Drop a cheque here</p>}
            </section>
          );
        })}
      </div>
      <AnimatePresence>
        {notice && (
          <motion.p key={notice.id} role="status" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto flex w-fit items-center gap-2 rounded-full border bg-popover px-3.5 py-2 text-xs font-medium shadow-raised">
            <Undo2 className="size-3.5 text-warning" /> {notice.text}
          </motion.p>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {pending && (
          <Confirm
            pending={pending}
            onCancel={() => setPending(null)}
            onConfirm={(reason) => {
              apply(pending.cheque, pending.to, reason);
              setPending(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
