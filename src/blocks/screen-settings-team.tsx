// Team settings screen: a seat meter, a searchable members list with a role menu on every row,
// pending invitations you can resend or revoke, and an invite dialog with an email chip input
// (type or paste addresses, Enter, comma or space turns them into chips, Backspace removes the last
// one, bad addresses are flagged before you can send).
//
// Press is the gesture: open a role menu (arrow keys, Escape, focus returns), remove with an Undo
// toast, resend, revoke, send invites. Tablet and desktop show a table, phones show cards and the
// invite dialog becomes a bottom sheet. Layout is container-query only (@3xl, @5xl). The dialog
// traps focus and closes on Escape; toasts are a polite live region.

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Mail, Plus, Search, Send, Undo2, UserPlus, Users, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenSettingsTeamProps = {
  /** Total seats on the plan. */
  seats?: number;
  /** Role pre-selected in the invite dialog. */
  defaultInviteRole?: Role;
  className?: string;
};

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export type Role = "Owner" | "Admin" | "Member" | "Viewer";
const ROLES: { name: Role; blurb: string }[] = [
  { name: "Owner", blurb: "Full access, billing and deletion" },
  { name: "Admin", blurb: "Manage people, projects and settings" },
  { name: "Member", blurb: "Create and edit projects" },
  { name: "Viewer", blurb: "Read-only access" },
];
const TONES = ["bg-primary/15 text-primary", "bg-success/15 text-success", "bg-warning/25 text-foreground", "bg-destructive/15 text-destructive", "bg-accent text-accent-foreground"];

type Member = { id: string; name: string; email: string; role: Role; active: string };
const MEMBERS: Member[] = [
  { id: "m1", name: "Maya Chen", email: "maya@acme.studio", role: "Owner", active: "Active now" },
  { id: "m2", name: "Daniel Okoye", email: "daniel@acme.studio", role: "Admin", active: "12 min ago" },
  { id: "m3", name: "Priya Raman", email: "priya@acme.studio", role: "Member", active: "1 hour ago" },
  { id: "m4", name: "Lucas Ferreira", email: "lucas@acme.studio", role: "Member", active: "Yesterday" },
  { id: "m5", name: "Hannah Berg", email: "hannah@acme.studio", role: "Viewer", active: "Dec 12" },
  { id: "m6", name: "Aiko Tanaka", email: "aiko@acme.studio", role: "Admin", active: "Dec 11" },
  { id: "m7", name: "Tomás Silva", email: "tomas@acme.studio", role: "Member", active: "Dec 9" },
];
type Invite = { id: string; email: string; role: Role; sent: string };
const INVITES: Invite[] = [
  { id: "i1", email: "sofia.ramos@gmail.com", role: "Member", sent: "Sent 2 days ago" },
  { id: "i2", email: "j.weber@northwind.io", role: "Viewer", sent: "Sent 5 days ago" },
];

const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
function Table({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border bg-card shadow-card">{children}</div>;
}

function Avatar({ name, i, className }: { name: string; i: number; className?: string }) {
  const initials = name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
  return <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold", TONES[i % TONES.length], className)}>{initials}</span>;
}

function RoleMenu({ value, onPick, onRemove, locked, label, up }: { value: Role; onPick: (r: Role) => void; onRemove?: () => void; locked?: boolean; label: string; up?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const items = () => [...(box.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? [])];
  useEffect(() => {
    if (!open) return;
    window.setTimeout(() => (items().find((i) => i.getAttribute("aria-checked") === "true") ?? items()[0])?.focus(), 0);
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const onKey = (e: KeyboardEvent) => {
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
    else if (e.key === "Escape") { e.stopPropagation(); setOpen(false); btn.current?.focus(); }
    else if (e.key === "Tab") setOpen(false);
  };
  return (
    <div ref={box} className="relative" onKeyDown={onKey}>
      <button ref={btn} type="button" disabled={locked} aria-haspopup="menu" aria-expanded={open} aria-label={`${label}: role ${value}`} onClick={() => setOpen((o) => !o)} className={cn("flex h-10 items-center gap-1.5 rounded-xl border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted active:scale-[0.97] disabled:opacity-60 disabled:hover:bg-background", FOCUS)}>
        {value}
        {!locked && <ChevronDown className={cn("size-3.5 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" aria-label={`Role for ${label}`} initial={{ opacity: 0, scale: 0.96, y: up ? 6 : -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.14 }} className={cn("absolute end-0 z-20 w-64 rounded-2xl border bg-popover p-1.5 shadow-raised", up ? "bottom-full mb-1.5 origin-bottom-right" : "top-full mt-1.5 origin-top-right")}>
            {ROLES.filter((r) => r.name !== "Owner").map((r) => (
              <button key={r.name} type="button" role="menuitemradio" aria-checked={value === r.name} onClick={() => { onPick(r.name); setOpen(false); btn.current?.focus(); }} className={cn("flex min-h-11 w-full items-start gap-2 rounded-xl px-2.5 py-2 text-start transition-colors hover:bg-muted", FOCUS)}>
                <Check className={cn("mt-0.5 size-4 shrink-0", value === r.name ? "opacity-100" : "opacity-0")} aria-hidden />
                <span><span className="block text-sm font-medium">{r.name}</span><span className="block text-xs text-muted-foreground">{r.blurb}</span></span>
              </button>
            ))}
            {onRemove && (
              <>
                <div className="my-1 border-t" role="separator" />
                <button type="button" role="menuitem" onClick={() => { setOpen(false); onRemove(); }} className={cn("flex min-h-11 w-full items-center gap-2 rounded-xl px-2.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10", FOCUS)}>
                  <X className="size-4" aria-hidden />Remove from team
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type Chip = { email: string; error?: string };

function InviteDialog({ open, onClose, onSend, existing, defaultRole }: { open: boolean; onClose: () => void; onSend: (emails: string[], role: Role) => void; existing: string[]; defaultRole: Role }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<Element | null>(null);
  const [chips, setChips] = useState<Chip[]>([]);
  const [draft, setDraft] = useState("");
  const [role, setRole] = useState<Role>(defaultRole);
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    setChips([]); setDraft(""); setRole(defaultRole);
    window.setTimeout(() => input.current?.focus(), 30);
    return () => (opener.current as HTMLElement | null)?.focus?.();
  }, [open, defaultRole]);

  const commit = (text: string) => {
    const parts = text.split(/[\s,;]+/).map((p) => p.trim().toLowerCase()).filter(Boolean);
    if (!parts.length) return;
    setChips((cur) => {
      const next = [...cur];
      for (const p of parts) {
        if (next.some((c) => c.email === p)) continue;
        next.push({ email: p, error: !emailOk(p) ? "Not a valid email" : existing.includes(p) ? "Already on the team" : undefined });
      }
      return next;
    });
    setDraft("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === "," || e.key === " " || e.key === ";") {
      if (draft.trim()) { e.preventDefault(); commit(draft); }
      else if (e.key === "Enter" && ready) { e.preventDefault(); send(); }
    } else if (e.key === "Backspace" && !draft) setChips((c) => c.slice(0, -1));
  };
  const bad = chips.filter((c) => c.error);
  const ready = chips.length > 0 && bad.length === 0;
  const send = () => { const all = draft.trim() ? [...chips] : chips; if (all.length && !all.some((c) => c.error)) { onSend(all.map((c) => c.email), role); onClose(); } };

  const trap = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
    if (e.key !== "Tab" || !ref.current) return;
    const f = [...ref.current.querySelectorAll<HTMLElement>("input,button:not([disabled])")];
    const a = document.activeElement;
    if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };
  return (
    <AnimatePresence>
      {open && (
        <div className="absolute inset-0 z-30 flex items-end justify-center @md:items-center @md:p-4" onKeyDown={trap}>
          <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-foreground/40 backdrop-blur-[2px]" />
          <motion.div ref={ref} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} initial={{ opacity: 0, y: 40, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30 }} transition={SPRING} className="relative w-full max-w-lg rounded-t-3xl border bg-popover p-5 shadow-raised @md:rounded-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id={`${id}-t`} className="text-base font-semibold">Invite people</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Paste or type email addresses. They'll get a link to join.</p>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted", FOCUS)}><X className="size-4" aria-hidden /></button>
            </div>
            <label htmlFor={`${id}-in`} className="mt-4 block text-sm font-medium">Email addresses</label>
            <div onClick={() => input.current?.focus()} className="mt-1.5 flex max-h-40 min-h-12 cursor-text flex-wrap items-center gap-1.5 overflow-auto rounded-xl border bg-background p-2 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30">
              <AnimatePresence initial={false}>
                {chips.map((c) => (
                  <motion.span key={c.email} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={SPRING} className={cn("flex h-8 items-center gap-1 rounded-lg ps-2.5 pe-1 text-xs font-medium", c.error ? "bg-destructive/12 text-destructive" : "bg-accent text-accent-foreground")}>
                    {c.email}
                    <button type="button" aria-label={`Remove ${c.email}`} onClick={() => setChips((cs) => cs.filter((x) => x.email !== c.email))} className={cn("flex size-6 items-center justify-center rounded-md hover:bg-foreground/10", FOCUS)}><X className="size-3" aria-hidden /></button>
                  </motion.span>
                ))}
              </AnimatePresence>
              <input id={`${id}-in`} ref={input} value={draft} onChange={(e) => (/[,;\s]$/.test(e.target.value) && e.target.value.trim().length > 1 ? commit(e.target.value) : setDraft(e.target.value))} onKeyDown={onKeyDown} onBlur={() => commit(draft)} onPaste={(e) => { const t = e.clipboardData.getData("text"); if (/[\s,;]/.test(t.trim())) { e.preventDefault(); commit(t); } }} placeholder={chips.length ? "" : "name@company.com"} inputMode="email" autoComplete="off" className="h-8 min-w-36 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground" />
            </div>
            <p role="status" aria-live="polite" className={cn("mt-1.5 min-h-4 text-xs", bad.length ? "text-destructive" : "text-muted-foreground")}>
              {bad.length ? `${bad[0].email}: ${bad[0].error}. Remove it to continue.` : chips.length ? `${chips.length} ${chips.length === 1 ? "person" : "people"} ready to invite` : "Separate several with a comma, space or new line."}
            </p>
            <fieldset className="mt-3">
              <legend className="text-sm font-medium">Role</legend>
              <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
                {ROLES.slice(1).map((r) => (
                  <button key={r.name} type="button" aria-pressed={role === r.name} onClick={() => setRole(r.name)} className={cn("relative h-10 rounded-lg text-sm font-medium transition-colors", FOCUS, role === r.name ? "text-foreground" : "text-muted-foreground")}>
                    {role === r.name && <motion.span layoutId={`${id}-role`} transition={SPRING} className="absolute inset-0 rounded-lg bg-card shadow-card" />}
                    <span className="relative">{r.name}</span>
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">{ROLES.find((r) => r.name === role)?.blurb}</p>
            </fieldset>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={onClose} className={cn("h-11 rounded-xl px-4 text-sm font-medium hover:bg-muted", FOCUS)}>Cancel</button>
              <button type="button" disabled={!ready} onClick={send} className={cn("flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground shadow-card transition-[opacity,transform] active:scale-[0.97] disabled:opacity-40", FOCUS)}>
                <Send className="size-4" aria-hidden />Send {chips.length > 1 ? `${chips.length} invites` : "invite"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ScreenSettingsTeam({ seats = 10, defaultInviteRole = "Member", className }: ScreenSettingsTeamProps) {
  const [members, setMembers] = useState(MEMBERS);
  const [invites, setInvites] = useState(INVITES);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"All" | Role>("All");
  const [dialog, setDialog] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [resent, setResent] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.undo ? 5000 : 2600);
    return () => window.clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!resent) return;
    const t = window.setTimeout(() => setResent(null), 1800);
    return () => window.clearTimeout(t);
  }, [resent]);

  const rows = useMemo(() => members.filter((m) => (filter === "All" || m.role === filter) && `${m.name} ${m.email}`.toLowerCase().includes(q.trim().toLowerCase())), [members, filter, q]);
  const used = members.length + invites.length;
  const full = used >= seats;

  const remove = (m: Member) => {
    const idx = members.findIndex((x) => x.id === m.id);
    setMembers((a) => a.filter((x) => x.id !== m.id));
    setToast({ text: `${m.name} removed`, undo: () => { setMembers((a) => { const c = [...a]; c.splice(idx, 0, m); return c; }); setToast(null); } });
  };
  const send = (emails: string[], role: Role) => {
    setInvites((cur) => [...emails.map((e, i) => ({ id: `n${Date.now()}${i}`, email: e, role, sent: "Sent just now" })), ...cur]);
    setToast({ text: `${emails.length} ${emails.length === 1 ? "invite" : "invites"} sent` });
  };

  return (
    <div className={cn("@container relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground", className)}>
      <header className="flex shrink-0 items-center gap-3 border-b px-4 py-3 @3xl:px-8 @3xl:py-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">Settings</p>
          <h1 className="truncate text-lg font-semibold tracking-tight">Team</h1>
        </div>
        <button type="button" onClick={() => setDialog(true)} disabled={full} className={cn("flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card transition-[transform,opacity] active:scale-[0.97] disabled:opacity-40", FOCUS)}>
          <UserPlus className="size-4" aria-hidden /><span className="hidden @md:inline">Invite people</span><span className="@md:hidden">Invite</span>
        </button>
      </header>

      <main className="min-h-0 flex-1 overflow-auto p-4 @3xl:p-8">
        <div className="mx-auto flex max-w-4xl flex-col gap-5">
          <section aria-label="Seats" className="flex items-center gap-4 rounded-2xl border bg-card p-4 shadow-card">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Users className="size-5" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium"><span className="tabular-nums">{used}</span> of {seats} seats used</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={seats} aria-valuenow={used} aria-label="Seats used">
                <motion.div initial={false} animate={{ width: `${Math.min(100, (used / seats) * 100)}%` }} transition={SPRING} className={cn("h-full rounded-full", full ? "bg-warning" : "bg-primary")} />
              </div>
            </div>
            <p className="hidden text-xs text-muted-foreground @md:block">{full ? "Upgrade for more seats" : `${seats - used} left`}</p>
          </section>

          <section aria-label="Members">
            <div className="mb-3 flex flex-col gap-2 @3xl:flex-row @3xl:items-center @3xl:justify-between">
              <h2 className="text-sm font-semibold">Members <span className="ms-1 font-normal text-muted-foreground tabular-nums">{rows.length}</span></h2>
              <div className="flex flex-col gap-2 @md:flex-row @md:items-center">
                <div role="group" aria-label="Filter by role" className="-mx-1 flex gap-1 overflow-x-auto px-1">
                  {(["All", "Owner", "Admin", "Member", "Viewer"] as const).map((r) => (
                    <button key={r} type="button" aria-pressed={filter === r} onClick={() => setFilter(r)} className={cn("relative h-9 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors", FOCUS, filter === r ? "border-transparent text-primary-foreground" : "text-muted-foreground hover:bg-muted")}>
                      {filter === r && <motion.span layoutId="team-chip" transition={SPRING} className="absolute inset-0 rounded-full bg-primary" />}
                      <span className="relative">{r}</span>
                    </button>
                  ))}
                </div>
                <label className="relative block">
                  <span className="sr-only">Search members</span>
                  <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="h-10 w-full rounded-xl border bg-background ps-9 pe-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 @md:w-44" />
                </label>
              </div>
            </div>
            <Table>
              <div aria-hidden className="hidden grid-cols-[minmax(0,1fr)_130px_120px] gap-4 rounded-t-2xl border-b bg-muted/40 px-5 py-2.5 text-xs font-medium text-muted-foreground @3xl:grid">
                <span>Member</span><span>Role</span><span>Last active</span>
              </div>
              <ul>
                <AnimatePresence initial={false}>
                  {rows.map((m, i) => (
                    <motion.li key={m.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ ...SPRING, delay: Math.min(i, 6) * 0.03 }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-t px-4 py-3 first:border-t-0 @3xl:grid-cols-[minmax(0,1fr)_130px_120px] @3xl:gap-x-4 @3xl:px-5">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={m.name} i={members.findIndex((x) => x.id === m.id)} />
                        <div className="min-w-0"><p className="truncate text-sm font-medium">{m.name}</p><p className="truncate text-xs text-muted-foreground">{m.email}</p></div>
                      </div>
                      <div className="@3xl:col-start-2 @3xl:row-start-1">
                        <RoleMenu value={m.role} locked={m.role === "Owner"} label={m.name} up={i >= rows.length - 2 && rows.length > 3} onPick={(r) => { setMembers((a) => a.map((x) => (x.id === m.id ? { ...x, role: r } : x))); setToast({ text: `${m.name} is now ${r}` }); }} onRemove={m.role === "Owner" ? undefined : () => remove(m)} />
                      </div>
                      <p className="hidden text-sm text-muted-foreground @3xl:block">{m.active}</p>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
              {rows.length === 0 && (
                <div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
                  <Search className="size-6 text-muted-foreground" aria-hidden />
                  <p className="text-sm font-medium">No one matches "{q}"</p>
                  <button type="button" onClick={() => { setQ(""); setFilter("All"); }} className={cn("mt-1 h-10 rounded-xl border px-4 text-sm font-medium hover:bg-muted", FOCUS)}>Clear filters</button>
                </div>
              )}
            </Table>
          </section>

          <section aria-label="Pending invitations">
            <h2 className="mb-3 text-sm font-semibold">Pending invitations <span className="ms-1 font-normal text-muted-foreground tabular-nums">{invites.length}</span></h2>
            {invites.length === 0 ? (
              <div className="flex items-center gap-3 rounded-2xl border border-dashed p-4 text-sm text-muted-foreground"><Mail className="size-5" aria-hidden />No pending invitations.<button type="button" onClick={() => setDialog(true)} className={cn("ms-auto flex h-10 items-center gap-1.5 rounded-xl px-3 font-medium text-primary hover:bg-primary/10", FOCUS)}><Plus className="size-4" aria-hidden />Invite</button></div>
            ) : (
              <Table>
                <ul>
                  <AnimatePresence initial={false}>
                    {invites.map((v) => (
                      <motion.li key={v.id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="flex flex-wrap items-center gap-3 border-t px-4 py-3 first:border-t-0 @3xl:px-5">
                        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full border border-dashed text-muted-foreground"><Mail className="size-4" /></span>
                        <div className="min-w-0 flex-1 basis-40"><p className="truncate text-sm font-medium">{v.email}</p><p className="text-xs text-muted-foreground">{v.role} · {v.sent}</p></div>
                        <div className="flex gap-1.5">
                          <button type="button" onClick={() => setResent(v.id)} className={cn("flex h-10 min-w-24 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors hover:bg-muted active:scale-95", FOCUS)}>
                            {resent === v.id ? <><Check className="size-3.5 text-success" aria-hidden />Sent</> : <><Send className="size-3.5" aria-hidden />Resend</>}
                          </button>
                          <button type="button" aria-label={`Revoke invitation for ${v.email}`} onClick={() => { setInvites((a) => a.filter((x) => x.id !== v.id)); setToast({ text: "Invitation revoked", undo: () => { setInvites((a) => [v, ...a]); setToast(null); } }); }} className={cn("flex size-10 items-center justify-center rounded-xl border text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive active:scale-95", FOCUS)}><X className="size-4" aria-hidden /></button>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </Table>
            )}
          </section>
        </div>
      </main>

      <InviteDialog open={dialog} onClose={() => setDialog(false)} onSend={send} existing={[...members.map((m) => m.email), ...invites.map((i) => i.email)]} defaultRole={defaultInviteRole} />

      <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-5 z-40 flex justify-center px-4">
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
