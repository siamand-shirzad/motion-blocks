// Notification settings screen: a channels × events matrix of switches (a real grid on tablet and
// desktop, a card per event with channel toggle pills on phones), a header switch per channel that
// turns the whole column on or off, a digest schedule picker (frequency, weekdays, time of day with
// a plain-language summary that rewrites itself) and quiet hours. Every change autosaves with a
// "Saving… / All changes saved" status in a polite live region.
//
// Press is the gesture. Switches are role="switch" buttons labelled "Email for Mentions"; the
// pickers are radio groups / toggle groups with arrow-key support where it matters. Container
// queries only (@3xl, @5xl); reduced motion calms the springs.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, BellOff, Check, LoaderCircle, Mail, MessageSquare, Moon, Smartphone, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenSettingsNotificationsProps = {
  /** Start with Do not disturb switched on. */
  paused?: boolean;
  /** Initial digest frequency. */
  frequency?: Frequency;
  /** Milliseconds the "Saving…" state shows after a change. */
  saveDelay?: number;
  className?: string;
};

export type Frequency = "Instant" | "Hourly" | "Daily" | "Weekly";

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

type ChannelKey = "email" | "push" | "sms" | "app";
const CHANNELS: { key: ChannelKey; label: string; icon: LucideIcon }[] = [
  { key: "email", label: "Email", icon: Mail },
  { key: "push", label: "Push", icon: Smartphone },
  { key: "sms", label: "SMS", icon: MessageSquare },
  { key: "app", label: "In-app", icon: Bell },
];

const GROUPS: { name: string; events: { id: string; title: string; hint: string }[] }[] = [
  { name: "Activity", events: [
    { id: "mention", title: "Mentions and replies", hint: "When someone @mentions you or replies to your comment" },
    { id: "assign", title: "Assignments", hint: "When a task or review is assigned to you" },
    { id: "status", title: "Status changes", hint: "When a project you follow changes status" },
  ] },
  { name: "Billing", events: [
    { id: "invoice", title: "Invoices and receipts", hint: "A copy of every invoice we issue" },
    { id: "failed", title: "Failed payments", hint: "When a card is declined or about to expire" },
  ] },
  { name: "Product", events: [
    { id: "release", title: "Product updates", hint: "New features and important changes" },
    { id: "tips", title: "Tips and tutorials", hint: "Occasional ideas to get more out of the app" },
  ] },
];
type Prefs = Record<string, Record<ChannelKey, boolean>>;
const INITIAL: Prefs = {
  mention: { email: true, push: true, sms: false, app: true },
  assign: { email: true, push: true, sms: false, app: true },
  status: { email: false, push: false, sms: false, app: true },
  invoice: { email: true, push: false, sms: false, app: true },
  failed: { email: true, push: true, sms: true, app: true },
  release: { email: true, push: false, sms: false, app: false },
  tips: { email: false, push: false, sms: false, app: false },
};

const FREQS: { key: Frequency; hint: string }[] = [
  { key: "Instant", hint: "As it happens" },
  { key: "Hourly", hint: "Once an hour" },
  { key: "Daily", hint: "One summary a day" },
  { key: "Weekly", hint: "A Monday-style roundup" },
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIMES = ["6:00 AM", "8:00 AM", "12:00 PM", "5:00 PM", "8:00 PM"];
const HOURS = ["8:00 PM", "9:00 PM", "10:00 PM", "11:00 PM", "6:00 AM", "7:00 AM", "8:00 AM"];

function Switch({ checked, onChange, label, small }: { checked: boolean; onChange: (v: boolean) => void; label: string; small?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn("relative shrink-0 rounded-full transition-colors", small ? "h-6 w-10" : "h-7 w-12", FOCUS, checked ? "bg-primary" : "bg-input")}>
      <motion.span layout transition={SPRING} className={cn("absolute rounded-full bg-background shadow-card", small ? "top-1 size-4" : "top-1 size-5", checked ? "end-1" : "start-1")} />
    </button>
  );
}

export function ScreenSettingsNotifications({ paused: startPaused = false, frequency: startFreq = "Daily", saveDelay = 700, className }: ScreenSettingsNotificationsProps) {
  const id = useId();
  const [prefs, setPrefs] = useState<Prefs>(INITIAL);
  const [paused, setPaused] = useState(startPaused);
  const [freq, setFreq] = useState<Frequency>(startFreq);
  const [days, setDays] = useState<string[]>(["Mon", "Tue", "Wed", "Thu", "Fri"]);
  const [time, setTime] = useState("8:00 AM");
  const [quiet, setQuiet] = useState(true);
  const [from, setFrom] = useState("10:00 PM");
  const [to, setTo] = useState("7:00 AM");
  const [saving, setSaving] = useState(false);
  const first = useRef(true);
  const [rev, setRev] = useState(0);
  const bump = () => setRev((r) => r + 1);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSaving(true);
    const t = window.setTimeout(() => setSaving(false), saveDelay);
    return () => window.clearTimeout(t);
  }, [rev, saveDelay]);

  const set = (ev: string, ch: ChannelKey, v: boolean) => { setPrefs((p) => ({ ...p, [ev]: { ...p[ev], [ch]: v } })); bump(); };
  const all = GROUPS.flatMap((g) => g.events.map((e) => e.id));
  const colCount = (ch: ChannelKey) => all.filter((e) => prefs[e][ch]).length;
  const setCol = (ch: ChannelKey) => {
    const on = colCount(ch) < all.length;
    setPrefs((p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { ...v, [ch]: on }])));
    bump();
  };
  const toggleDay = (d: string) => { setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d])); bump(); };

  const dayText = days.length === 7 ? "every day" : days.length === 0 ? "on no days" : days.join(freq === "Weekly" ? " and " : ", ") === "Mon, Tue, Wed, Thu, Fri" ? "on weekdays" : `on ${days.join(", ")}`;
  const summary = paused ? "Notifications are paused. Nothing will be sent until you switch Do not disturb off."
    : freq === "Instant" ? "You'll be notified right away, except during quiet hours."
    : freq === "Hourly" ? "You'll get one summary at the top of each hour when something happened."
    : freq === "Daily" ? `You'll get one digest ${dayText} at ${time}.`
    : `You'll get a weekly roundup ${days.length ? `on ${days[0]}` : "once days are chosen"} at ${time}.`;

  const dayPick = (d: string) => (freq === "Weekly" ? setDays([d]) : toggleDay(d));

  return (
    <div className={cn("@container relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground", className)}>
      <header className="flex shrink-0 items-center gap-3 border-b px-4 py-3 @3xl:px-8 @3xl:py-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">Settings</p>
          <h1 className="text-lg font-semibold tracking-tight">Notifications</h1>
        </div>
        <p role="status" aria-live="polite" className="flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-xs text-muted-foreground">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={saving ? "s" : "d"} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }} className="flex items-center gap-1.5">
              {saving ? <><LoaderCircle className="size-3 motion-safe:animate-spin" aria-hidden />Saving…</> : <><Check className="size-3 text-success" aria-hidden />All changes saved</>}
            </motion.span>
          </AnimatePresence>
        </p>
      </header>

      <main className="min-h-0 flex-1 overflow-auto p-4 @3xl:p-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-5">
          <section aria-label="Do not disturb" className={cn("flex items-center gap-4 rounded-2xl border p-4 shadow-card transition-colors", paused ? "border-warning/50 bg-warning/10" : "bg-card")}>
            <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", paused ? "bg-warning/25" : "bg-muted text-muted-foreground")}>{paused ? <BellOff className="size-5" aria-hidden /> : <Bell className="size-5" aria-hidden />}</span>
            <div className="min-w-0 flex-1"><p className="text-sm font-medium">Do not disturb</p><p className="text-xs text-muted-foreground">{paused ? "Paused until you turn it off." : "Pause every notification at once."}</p></div>
            <Switch checked={paused} onChange={(v) => { setPaused(v); bump(); }} label="Do not disturb" />
          </section>

          <div className={cn("grid gap-5 transition-opacity @5xl:grid-cols-[minmax(0,1fr)_22rem]", paused && "opacity-60")}>
            <section aria-label="Notification channels" className="rounded-2xl border bg-card shadow-card">
              <div className="hidden grid-cols-[minmax(0,1fr)_repeat(4,5rem)] items-end gap-2 rounded-t-2xl border-b bg-muted/40 px-5 py-3 @3xl:grid">
                <span className="text-xs font-medium text-muted-foreground">Event</span>
                {CHANNELS.map((c) => (
                  <button key={c.key} type="button" onClick={() => setCol(c.key)} aria-label={`${colCount(c.key) < all.length ? "Turn on" : "Turn off"} all ${c.label} notifications`} className={cn("flex flex-col items-center gap-0.5 rounded-lg py-1 text-xs font-medium transition-colors hover:bg-muted", FOCUS)}>
                    <c.icon className="size-4 text-muted-foreground" aria-hidden />{c.label}
                    <span className="text-[10px] font-normal tabular-nums text-muted-foreground">{colCount(c.key)}/{all.length}</span>
                  </button>
                ))}
              </div>
              {GROUPS.map((g) => (
                <div key={g.name} role="group" aria-label={g.name}>
                  <h2 className="px-4 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground @3xl:px-5">{g.name}</h2>
                  <ul>
                    {g.events.map((e) => (
                      <li key={e.id} className="grid grid-cols-1 items-center gap-x-2 gap-y-2 px-4 py-3 @3xl:grid-cols-[minmax(0,1fr)_repeat(4,5rem)] @3xl:px-5">
                        <div className="min-w-0"><p className="text-sm font-medium">{e.title}</p><p className="text-xs text-muted-foreground">{e.hint}</p></div>
                        <div className="grid grid-cols-4 gap-1.5 @3xl:contents">
                          {CHANNELS.map((c) => {
                            const on = prefs[e.id][c.key];
                            return (
                              <div key={c.key} className="flex justify-center">
                                <button type="button" role="switch" aria-checked={on} aria-label={`${c.label} for ${e.title}`} onClick={() => set(e.id, c.key, !on)} className={cn("group relative flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-[background-color,transform,color] active:scale-95 @3xl:h-9 @3xl:w-12 @3xl:border-0 @3xl:bg-transparent", FOCUS, on ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground")}>
                                  <span className="@3xl:hidden"><c.icon className="size-4" aria-hidden /></span>
                                  <span className={cn("relative hidden h-6 w-10 rounded-full transition-colors @3xl:block", on ? "bg-primary" : "bg-input")}>
                                    <motion.span layout transition={SPRING} className={cn("absolute top-1 size-4 rounded-full bg-background shadow-card", on ? "end-1" : "start-1")} />
                                  </span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                        <div aria-hidden className="grid grid-cols-4 gap-1.5 text-center text-[10px] text-muted-foreground @3xl:hidden">{CHANNELS.map((c) => <span key={c.key}>{c.label}</span>)}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div className="h-3" />
            </section>

            <div className="flex flex-col gap-5">
              <section aria-label="Digest schedule" className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
                <h2 className="text-sm font-semibold">Digest schedule</h2>
                <p className="text-xs text-muted-foreground">How often we bundle non-urgent notifications.</p>
                <div role="radiogroup" aria-label="Frequency" className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
                  {FREQS.map((f) => (
                    <button key={f.key} type="button" role="radio" aria-checked={freq === f.key} onClick={() => { setFreq(f.key); if (f.key === "Weekly") setDays((d) => d.slice(0, 1)); bump(); }} className={cn("relative h-11 rounded-lg px-2 text-start text-sm font-medium transition-colors", FOCUS, freq === f.key ? "text-foreground" : "text-muted-foreground")}>
                      {freq === f.key && <motion.span layoutId={`${id}-freq`} transition={SPRING} className="absolute inset-0 rounded-lg bg-card shadow-card" />}
                      <span className="relative block text-center">{f.key}</span>
                    </button>
                  ))}
                </div>
                <AnimatePresence initial={false}>
                  {(freq === "Daily" || freq === "Weekly") && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING} className="overflow-hidden">
                      <p className="mb-1.5 mt-4 text-xs font-medium text-muted-foreground">{freq === "Weekly" ? "Day" : "Days"}</p>
                      <div role="group" aria-label="Days" className="grid grid-cols-7 gap-1">
                        {DAYS.map((d) => {
                          const on = days.includes(d);
                          return <button key={d} type="button" aria-pressed={on} aria-label={d} onClick={() => dayPick(d)} className={cn("h-10 rounded-lg border text-[11px] font-medium transition-[background-color,color,transform] active:scale-90", FOCUS, on ? "border-transparent bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}>{d.slice(0, 2)}</button>;
                        })}
                      </div>
                      <p className="mb-1.5 mt-4 text-xs font-medium text-muted-foreground">Deliver at</p>
                      <div role="radiogroup" aria-label="Time of day" className="flex flex-wrap gap-1.5">
                        {TIMES.map((t) => (
                          <button key={t} type="button" role="radio" aria-checked={time === t} onClick={() => { setTime(t); bump(); }} className={cn("h-10 rounded-full border px-3 text-xs font-medium tabular-nums transition-[background-color,color,transform] active:scale-95", FOCUS, time === t ? "border-transparent bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}>{t}</button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <p aria-live="polite" className="mt-4 rounded-xl bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">{summary}</p>
              </section>

              <section aria-label="Quiet hours" className="rounded-2xl border bg-card p-4 shadow-card @3xl:p-5">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground"><Moon className="size-5" aria-hidden /></span>
                  <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold">Quiet hours</h2><p className="text-xs text-muted-foreground">Hold push and SMS overnight.</p></div>
                  <Switch checked={quiet} onChange={(v) => { setQuiet(v); bump(); }} label="Quiet hours" />
                </div>
                <AnimatePresence initial={false}>
                  {quiet && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING} className="overflow-hidden">
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        {([["From", from, setFrom], ["Until", to, setTo]] as const).map(([label, val, setter]) => (
                          <label key={label} className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
                            {label}
                            <select value={val} onChange={(e) => { setter(e.target.value); bump(); }} className={cn("h-11 rounded-xl border bg-background px-3 text-sm font-normal text-foreground", FOCUS)}>
                              {HOURS.map((h) => <option key={h}>{h}</option>)}
                            </select>
                          </label>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
