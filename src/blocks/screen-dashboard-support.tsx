// Support desk dashboard screen: a live customer-support operations workspace
// with an SLA summary strip, filterable ticket queue, selectable conversation
// reader with one-click resolve/escalate controls, and team load indicators.
//
// Responsive via container queries (@3xl, @5xl) so the gallery preview scales
// cleanly across desktop, tablet, and phone frames.
// Accessibility: header / main landmarks, real filter and action buttons,
// polite status announcements, and reduced-motion aware transitions.

import { useId, useMemo, useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { CheckCircle2, Clock, Headphones, Inbox, MessageSquare, Send, ShieldAlert, Users } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenDashboardSupportProps = {
  /** Initial queue filter. */
  initialFilter?: "all" | "open" | "urgent";
  className?: string;
};

type TicketStatus = "open" | "pending" | "resolved";

type Ticket = {
  id: string;
  customer: string;
  account: string;
  subject: string;
  preview: string;
  replyDraft: string;
  assignee: string;
  priority: "urgent" | "normal";
  status: TicketStatus;
  wait: string;
};

const SEED: Ticket[] = [
  {
    id: "SUP-418",
    customer: "Nadia Okafor",
    account: "Harbor Lofts",
    subject: "Invoice PDF missing VAT breakdown",
    preview: "Hi team, our accounts payable portal rejected INV-2048 because the 20% VAT line wasn't itemized separately.",
    replyDraft: "We've regenerated INV-2048 with the itemized VAT line and attached it to your billing portal.",
    assignee: "Maya",
    priority: "urgent",
    status: "open",
    wait: "4m",
  },
  {
    id: "SUP-417",
    customer: "Tomas Lindqvist",
    account: "Westbrook Builders",
    subject: "Add two dispatch seats before Monday",
    preview: "Can we upgrade our seat allowance from 12 to 14 and keep the same annual renewal date?",
    replyDraft: "I've added 2 prorated seats to your annual plan—both dispatchers can sign in right away.",
    assignee: "Sam",
    priority: "normal",
    status: "open",
    wait: "11m",
  },
  {
    id: "SUP-415",
    customer: "Priya Menon",
    account: "Northline Metals",
    subject: "Webhook retries timing out on EU cluster",
    preview: "We saw three 504 timeouts on order.created callbacks between 08:10 and 08:25 UTC.",
    replyDraft: "The EU worker pool scaled up at 08:26 UTC and all three queued deliveries succeeded.",
    assignee: "Devon",
    priority: "urgent",
    status: "pending",
    wait: "19m",
  },
  {
    id: "SUP-412",
    customer: "Claire Bennett",
    account: "Linden Street",
    subject: "Export CSV of Q1 stock counts",
    preview: "Where do we pull the signed-off aisle counts for our quarterly audit?",
    replyDraft: "Open Inventory → Count sheets and choose Export CSV in the top bar.",
    assignee: "Maya",
    priority: "normal",
    status: "resolved",
    wait: "34m",
  },
];

const AGENTS = [
  { name: "Maya", load: 78, active: 6 },
  { name: "Sam", load: 54, active: 4 },
  { name: "Devon", load: 66, active: 5 },
];

export function ScreenDashboardSupport({ initialFilter = "all", className }: ScreenDashboardSupportProps) {
  const replyId = useId();
  const reduced = useReducedMotion();
  const [tickets, setTickets] = useState<Ticket[]>(SEED);
  const [filter, setFilter] = useState<"all" | "open" | "urgent">(initialFilter);
  const [selectedId, setSelectedId] = useState<string>(SEED[0]!.id);
  const [draft, setDraft] = useState<string>(SEED[0]!.replyDraft);
  const [notice, setNotice] = useState<string>("");

  const visible = useMemo(() => {
    return tickets.filter((t) => {
      if (filter === "open") return t.status !== "resolved";
      if (filter === "urgent") return t.priority === "urgent" && t.status !== "resolved";
      return true;
    });
  }, [tickets, filter]);

  const active = tickets.find((t) => t.id === selectedId) ?? visible[0] ?? tickets[0]!;
  const openCount = tickets.filter((t) => t.status !== "resolved").length;
  const urgentCount = tickets.filter((t) => t.priority === "urgent" && t.status !== "resolved").length;
  const resolvedCount = tickets.filter((t) => t.status === "resolved").length;

  const spring = reduced ? { duration: 0.12 } : { type: "spring" as const, stiffness: 440, damping: 36 };

  const selectTicket = (t: Ticket) => {
    setSelectedId(t.id);
    setDraft(t.replyDraft);
  };

  const setStatus = (id: string, status: TicketStatus) => {
    setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    setNotice(`${id} marked ${status}`);
  };

  return (
    <div className={cn("@container flex h-full min-h-[42rem] w-full flex-col bg-background text-foreground", className)}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Headphones className="size-4" />
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight">Support desk</p>
            <p className="text-xs text-muted-foreground">Live SLA queue · EU & UK accounts</p>
          </div>
        </div>

        <LayoutGroup id="support-filter">
          <div role="group" aria-label="Ticket filter" className="inline-flex rounded-xl border bg-muted/60 p-0.5 text-xs">
            {([
              ["all", `All (${tickets.length})`],
              ["open", `Open (${openCount})`],
              ["urgent", `Urgent (${urgentCount})`],
            ] as const).map(([key, label]) => {
              const on = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(key)}
                  className={cn(
                    "relative rounded-lg px-2.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {on && <motion.span layoutId="support-filter-pill" transition={spring} className="absolute inset-0 rounded-lg bg-card shadow-card" />}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>
      </header>

      <main className="flex flex-1 flex-col gap-4 p-5">
        <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
          {[
            { label: "Open queue", value: String(openCount), note: "Target < 10", icon: Inbox },
            { label: "Urgent SLA", value: String(urgentCount), note: "15m response cap", icon: ShieldAlert },
            { label: "First reply", value: "6m 12s", note: "98.4% within SLA", icon: Clock },
            { label: "Resolved today", value: String(24 + resolvedCount), note: "+12% vs yesterday", icon: CheckCircle2 },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border bg-card p-3.5 shadow-card">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{stat.label}</span>
                <stat.icon className="size-3.5" />
              </div>
              <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums">{stat.value}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{stat.note}</p>
            </div>
          ))}
        </div>

        <div className="grid flex-1 gap-4 @3xl:grid-cols-[19rem_1fr] @5xl:grid-cols-[20rem_1fr_15rem]">
          <section aria-label="Ticket queue" className="flex flex-col gap-2 rounded-2xl border bg-card p-3 shadow-card">
            <div className="flex items-center justify-between px-1 text-xs font-medium text-muted-foreground">
              <span>Queue</span>
              <span className="tabular-nums">{visible.length} shown</span>
            </div>
            <div className="space-y-1.5">
              {visible.map((t) => {
                const selected = t.id === active.id;
                return (
                  <motion.button
                    key={t.id}
                    layout={!reduced}
                    transition={spring}
                    type="button"
                    onClick={() => selectTicket(t)}
                    className={cn(
                      "w-full rounded-xl border p-3 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected ? "border-primary/40 bg-primary/5" : "border-transparent bg-background hover:bg-muted/60",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-muted-foreground">{t.id}</span>
                      <span className={cn(
                        "rounded-full px-1.5 py-0.5 font-medium capitalize",
                        t.status === "resolved"
                          ? "bg-success/15 text-success"
                          : t.priority === "urgent"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-muted text-muted-foreground",
                      )}>
                        {t.status === "resolved" ? "Resolved" : t.priority}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-foreground">{t.subject}</p>
                    <p className="mt-0.5 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="truncate">{t.account}</span>
                      <span className="shrink-0 tabular-nums">{t.wait}</span>
                    </p>
                  </motion.button>
                );
              })}
            </div>
          </section>

          <section aria-label="Selected ticket" className="flex flex-col justify-between rounded-2xl border bg-card p-4 shadow-card">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-mono">{active.id}</span>
                    <span>·</span>
                    <span>{active.account}</span>
                    <span>·</span>
                    <span>Owner: {active.assignee}</span>
                  </div>
                  <h2 className="mt-1 text-base font-semibold tracking-tight">{active.subject}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStatus(active.id, active.status === "resolved" ? "open" : "resolved")}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active.status === "resolved" ? "border bg-muted text-foreground" : "bg-primary text-primary-foreground",
                  )}
                >
                  <CheckCircle2 className="size-3.5" />
                  {active.status === "resolved" ? "Reopen" : "Resolve"}
                </button>
              </div>

              <div className="mt-4 rounded-xl border bg-background p-3.5">
                <div className="mb-1.5 flex items-center gap-2 text-xs">
                  <MessageSquare className="size-3.5 text-primary" />
                  <span className="font-medium text-foreground">{active.customer}</span>
                  <span className="text-muted-foreground">{active.wait} ago</span>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">{active.preview}</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border bg-muted/30 p-3">
              <label htmlFor={replyId} className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Reply to {active.customer}
              </label>
              <textarea
                id={replyId}
                rows={3}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="w-full resize-none rounded-lg border bg-card p-2.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted-foreground">Status: {active.status}</span>
                <button
                  type="button"
                  onClick={() => setStatus(active.id, "resolved")}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Send className="size-3" />
                  Send & resolve
                </button>
              </div>
            </div>
          </section>

          <aside aria-label="Agent workload" className="hidden flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card @5xl:flex">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Users className="size-3.5 text-primary" />
              On-shift load
            </div>
            <div className="space-y-3">
              {AGENTS.map((agent) => (
                <div key={agent.name}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium">{agent.name}</span>
                    <span className="text-muted-foreground tabular-nums">{agent.active} open</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${agent.load}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </main>

      <p role="status" aria-live="polite" className="sr-only">{notice}</p>
    </div>
  );
}
