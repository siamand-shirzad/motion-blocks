// Empty-states gallery: six illustrated "nothing here yet" screens (inbox, projects, search,
// notifications, team, files), each with a short explanation, a primary action and a quiet
// secondary one. The list is a real tablist (arrow keys, Home/End, roving tabindex): a
// vertical list from the tablet width up, a scrollable row of pills on a phone. The artwork is
// hand-drawn SVG that idles gently (floating, blinking, drifting) and re-plays its entrance
// when you switch. Pressing an action shows a polite toast so the demo feels alive.
// Reduced motion: the idle loops stop, entrance transforms calm down.

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, FolderPlus, Inbox, Search, SearchX, Upload, UserPlus, Users, FolderOpen, Check, BellOff, CloudUpload } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenEmptyStatesProps = {
  /** Which state is selected first (0-5). */
  initial?: number;
  /** Strength of the idle floating motion, 0 turns it off. */
  idle?: number;
  className?: string;
};

type State = {
  id: string;
  tab: string;
  note: string;
  icon: typeof Inbox;
  title: string;
  body: string;
  primary: string;
  secondary: string;
  toast: string;
  tip: string;
};

const STATES: State[] = [
  { id: "inbox", tab: "Inbox", note: "All caught up", icon: Inbox, title: "Inbox zero. Enjoy it.", body: "Everything has been read, replied to or archived. New messages will land here the moment they arrive.", primary: "Compose message", secondary: "View archive", toast: "New message draft opened", tip: "Press C anywhere to compose." },
  { id: "projects", tab: "Projects", note: "Start something", icon: FolderOpen, title: "No projects yet", body: "Projects bring tasks, files and conversations into one place. Start from scratch or pick a template.", primary: "Create project", secondary: "Browse templates", toast: "Project “Untitled” created", tip: "Templates save about 20 minutes of setup." },
  { id: "search", tab: "Search", note: "No matches", icon: SearchX, title: "No results for “quarterly forcast”", body: "Check the spelling or try a broader term. Filters are narrowing this search, so clearing them may help.", primary: "Clear filters", secondary: "Search all workspaces", toast: "Filters cleared · 48 results", tip: "Did you mean “quarterly forecast”?" },
  { id: "notifications", tab: "Notifications", note: "Quiet for now", icon: BellOff, title: "You’re all caught up", body: "When someone mentions you, assigns a task or replies to a thread, you’ll see it here first.", primary: "Notification settings", secondary: "Mute for today", toast: "Notifications muted until tomorrow", tip: "Turn on mobile push to never miss a mention." },
  { id: "team", tab: "Team", note: "Just you", icon: Users, title: "It’s quiet in here", body: "Invite your teammates to share projects, leave comments and see who’s working on what.", primary: "Invite teammates", secondary: "Copy invite link", toast: "Invite link copied", tip: "Teammates join in seconds. No credit card needed." },
  { id: "files", tab: "Files", note: "Drop to upload", icon: CloudUpload, title: "Drop files to get started", body: "Upload images, PDFs and spreadsheets. We’ll preview them and keep every version safe.", primary: "Upload files", secondary: "Import from Drive", toast: "Choose files to upload…", tip: "Drag a folder here to keep its structure." },
];

const CTA_ICONS = [Inbox, FolderPlus, Search, Bell, UserPlus, Upload];

/** Shared: a soft ground shadow under every illustration. */
const Ground = () => <ellipse cx="120" cy="168" rx="62" ry="8" fill="var(--muted)" />;

function Float({ children, amp, delay = 0, d = 4 }: { children: ReactNode; amp: number; delay?: number; d?: number }) {
  return (
    <motion.g animate={amp ? { y: [0, -amp, 0] } : { y: 0 }} transition={{ duration: d, repeat: Infinity, ease: "easeInOut", delay }}>
      {children}
    </motion.g>
  );
}

function Art({ id, idle }: { id: string; idle: number }) {
  const spring = { type: "spring", stiffness: 220, damping: 16 } as const;
  const common = { viewBox: "0 0 240 180", className: "h-44 w-auto @3xl:h-52", "aria-hidden": true, fill: "none" } as const;
  switch (id) {
    case "inbox":
      return (
        <svg {...common}>
          <Ground />
          <Float amp={idle * 4}>
            <path d="M52 100 70 62a8 8 0 0 1 7-4h86a8 8 0 0 1 7 4l18 38v40a10 10 0 0 1-10 10H62a10 10 0 0 1-10-10v-40Z" fill="var(--card)" stroke="var(--border)" strokeWidth="3" strokeLinejoin="round" />
            <path d="M52 100h46a8 8 0 0 1 8 8 14 14 0 0 0 28 0 8 8 0 0 1 8-8h46" stroke="var(--border)" strokeWidth="3" strokeLinejoin="round" />
            <motion.g initial={{ y: -30, opacity: 0, scale: 0.5 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ ...spring, delay: 0.15 }} style={{ transformOrigin: "120px 60px" }}>
              <circle cx="120" cy="58" r="20" fill="var(--success)" />
              <motion.path d="m110 58 7 7 13-14" stroke="var(--primary-foreground)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5, duration: 0.4 }} />
            </motion.g>
          </Float>
          {[[58, 40, 4], [190, 48, 3], [176, 24, 2.5], [76, 20, 2.5]].map(([x, y, r], i) => (
            <motion.circle key={i} cx={x} cy={y} r={r} fill="var(--chart-3)" animate={idle ? { opacity: [0.2, 1, 0.2], scale: [0.8, 1.2, 0.8] } : { opacity: 0.7 }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.5 }} style={{ transformOrigin: `${x}px ${y}px` }} />
          ))}
        </svg>
      );
    case "projects":
      return (
        <svg {...common}>
          <Ground />
          <Float amp={idle * 4}>
            <path d="M44 62a8 8 0 0 1 8-8h38l12 14h86a8 8 0 0 1 8 8v66a8 8 0 0 1-8 8H52a8 8 0 0 1-8-8V62Z" fill="var(--card)" stroke="var(--primary)" strokeWidth="3" strokeDasharray="7 7" strokeLinejoin="round" />
            <motion.g initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring, delay: 0.2 }} style={{ transformOrigin: "120px 108px" }}>
              <circle cx="120" cy="108" r="22" fill="var(--primary)" />
              <path d="M120 97v22M109 108h22" stroke="var(--primary-foreground)" strokeWidth="4.5" strokeLinecap="round" />
            </motion.g>
          </Float>
          {[0, 1, 2].map((i) => (
            <motion.rect key={i} x={170 + i * 4} y={38 + i * 12} width={30 - i * 6} height="7" rx="3.5" fill="var(--accent)" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.1 }} />
          ))}
        </svg>
      );
    case "search":
      return (
        <svg {...common}>
          <Ground />
          {[0, 1, 2].map((i) => (
            <motion.rect key={i} x={48 + i * 3} y={40 + i * 30} width="110" height="22" rx="7" fill="var(--card)" stroke="var(--border)" strokeWidth="2.5" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }} />
          ))}
          <motion.g animate={idle ? { x: [0, 10, -4, 0], y: [0, -6, 4, 0], rotate: [0, 6, -4, 0] } : {}} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }} style={{ transformOrigin: "150px 100px" }}>
            <circle cx="150" cy="96" r="32" fill="var(--background)" fillOpacity=".85" stroke="var(--primary)" strokeWidth="6" />
            <path d="m173 120 22 22" stroke="var(--primary)" strokeWidth="9" strokeLinecap="round" />
            <path d="M139 86a11 11 0 1 1 15 10c-3 2-4 4-4 7M150 112v.5" stroke="var(--muted-foreground)" strokeWidth="4.5" strokeLinecap="round" />
          </motion.g>
        </svg>
      );
    case "notifications":
      return (
        <svg {...common}>
          <Ground />
          <Float amp={idle * 3} d={5}>
            <motion.g animate={idle ? { rotate: [0, 7, -7, 4, 0] } : {}} transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 3.2 }} style={{ transformOrigin: "120px 46px" }}>
              <path d="M120 40c-22 0-36 16-36 38 0 22-8 30-14 38h100c-6-8-14-16-14-38 0-22-14-38-36-38Z" fill="var(--card)" stroke="var(--primary)" strokeWidth="3.5" strokeLinejoin="round" />
              <path d="M106 124a14 14 0 0 0 28 0" stroke="var(--primary)" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="120" cy="36" r="5" fill="var(--primary)" />
            </motion.g>
          </Float>
          {["z", "Z", "Z"].map((c, i) => (
            <motion.text key={i} x={170 + i * 14} y={72 - i * 20} fontSize={13 + i * 5} fontWeight="700" fill="var(--muted-foreground)" animate={idle ? { opacity: [0, 1, 0], y: [0, -8, -14] } : { opacity: 0.6 }} transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.6 }}>{c}</motion.text>
          ))}
        </svg>
      );
    case "team":
      return (
        <svg {...common}>
          <Ground />
          {[[78, 96], [120, 80], [162, 96]].map(([x, y], i) => (
            <Float key={i} amp={idle * 3} delay={i * 0.5} d={3.6}>
              <motion.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay: 0.1 + i * 0.1 }} style={{ transformOrigin: `${x}px ${y + 20}px` }}>
                <circle cx={x} cy={y - 10} r="14" fill={i === 1 ? "var(--primary)" : "var(--card)"} stroke={i === 1 ? "var(--primary)" : "var(--input)"} strokeWidth="3" strokeDasharray={i === 1 ? undefined : "5 5"} />
                <path d={`M${x - 24} ${y + 40}a24 22 0 0 1 48 0Z`} fill={i === 1 ? "var(--primary)" : "var(--card)"} stroke={i === 1 ? "var(--primary)" : "var(--input)"} strokeWidth="3" strokeDasharray={i === 1 ? undefined : "5 5"} strokeLinejoin="round" />
              </motion.g>
            </Float>
          ))}
          <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 0.5 }} style={{ transformOrigin: "184px 70px" }}>
            <circle cx="184" cy="70" r="14" fill="var(--success)" /><path d="M184 63v14M177 70h14" stroke="var(--primary-foreground)" strokeWidth="3.5" strokeLinecap="round" />
          </motion.g>
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <Ground />
          <rect x="42" y="50" width="156" height="104" rx="14" fill="var(--card)" stroke="var(--primary)" strokeWidth="3" strokeDasharray="8 8" />
          <Float amp={idle * 5} d={2.8}>
            <path d="M92 108a18 18 0 0 1 4-35 26 26 0 0 1 49-4 22 22 0 0 1 3 43H92Z" fill="var(--accent)" stroke="var(--primary)" strokeWidth="3.5" strokeLinejoin="round" />
            <motion.g animate={idle ? { y: [4, -4, 4] } : {}} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}>
              <path d="M120 112V86m-9 9 9-9 9 9" stroke="var(--primary)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            </motion.g>
          </Float>
          {[[62, 134], [178, 40]].map(([x, y], i) => (
            <motion.rect key={i} x={x} y={y} width="16" height="20" rx="3" fill="var(--card)" stroke="var(--chart-2)" strokeWidth="2.5" initial={{ opacity: 0, y: y - 16 }} animate={{ opacity: 1, y }} transition={{ delay: 0.3 + i * 0.15, ...spring }} />
          ))}
        </svg>
      );
  }
}

export function ScreenEmptyStates({ initial = 0, idle = 1, className }: ScreenEmptyStatesProps) {
  const uid = useId();
  const [index, setIndex] = useState(Math.min(Math.max(initial, 0), STATES.length - 1));
  const [toast, setToast] = useState("");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const s = STATES[index];
  const CtaIcon = CTA_ICONS[index];

  const say = (text: string) => {
    setToast(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(""), 2200);
  };
  const focusTab = (i: number) => {
    const n = (i + STATES.length) % STATES.length;
    setIndex(n);
    tabs.current[n]?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const map: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 };
    if (e.key in map) { e.preventDefault(); focusTab(index + map[e.key]); }
    else if (e.key === "Home") { e.preventDefault(); focusTab(0); }
    else if (e.key === "End") { e.preventDefault(); focusTab(STATES.length - 1); }
  };

  return (
    <div className={cn("relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground @3xl:flex-row", className)}>
      <aside className="shrink-0 border-b bg-card/50 @3xl:w-64 @3xl:border-b-0 @3xl:border-e @5xl:w-72">
        <div className="hidden px-6 pb-3 pt-7 @3xl:block">
          <h1 className="text-lg font-semibold tracking-tight">Empty states</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">Six moments when there’s nothing to show, and what to do next.</p>
        </div>
        <div className="px-4 pt-4 @3xl:hidden"><h1 className="text-base font-semibold tracking-tight">Empty states</h1></div>
        <div role="tablist" aria-label="Empty state examples" onKeyDown={onKey} className="flex gap-1.5 overflow-x-auto p-3 [scrollbar-width:none] @3xl:flex-col @3xl:gap-1 @3xl:overflow-visible @3xl:px-3 @3xl:pb-6">
          {STATES.map((st, i) => {
            const on = i === index;
            return (
              <button
                key={st.id}
                ref={(el) => { tabs.current[i] = el; }}
                id={`${uid}-tab-${st.id}`}
                role="tab"
                type="button"
                aria-selected={on}
                aria-controls={`${uid}-panel`}
                tabIndex={on ? 0 : -1}
                onClick={() => setIndex(i)}
                className={cn("relative flex h-11 shrink-0 items-center gap-2.5 rounded-xl px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 @3xl:h-14 @3xl:w-full", on ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {on && <motion.span layoutId={`${uid}-tabbg`} className="absolute inset-0 rounded-xl bg-muted ring-1 ring-border" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <span className={cn("relative flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors @3xl:size-8", on ? "bg-primary text-primary-foreground" : "bg-muted")}><st.icon className="size-4" /></span>
                <span className="relative text-start leading-tight">
                  <span className="block">{st.tab}</span>
                  <span className="hidden text-xs font-normal text-muted-foreground @3xl:block">{st.note}</span>
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      <main className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-auto p-4 @md:p-8">
        <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${s.id}`} tabIndex={0} className="w-full max-w-[34rem] rounded-3xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={s.id} initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ type: "spring", stiffness: 320, damping: 28 }} className="flex flex-col items-center rounded-3xl border bg-card px-5 py-8 text-center shadow-card @md:px-10 @md:py-10">
              <div className="relative">
                <span aria-hidden className="absolute inset-x-6 inset-y-4 rounded-full bg-primary/8 blur-2xl" />
                <Art id={s.id} idle={idle} />
              </div>
              <h2 className="mt-4 text-xl font-semibold tracking-tight @md:text-2xl">{s.title}</h2>
              <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-muted-foreground">{s.body}</p>
              <div className="mt-6 flex w-full flex-col items-stretch gap-2.5 @md:w-auto @md:flex-row">
                <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={() => say(s.toast)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[15px] font-medium text-primary-foreground shadow-card transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <CtaIcon className="size-[18px]" />{s.primary}
                </motion.button>
                <button type="button" onClick={() => say(`${s.secondary} (demo)`)} className="flex h-11 items-center justify-center rounded-xl border bg-card px-5 text-[15px] font-medium shadow-card transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">{s.secondary}</button>
              </div>
              <p className="mt-6 flex items-center gap-1.5 text-xs text-muted-foreground"><Check className="size-3.5 text-success" strokeWidth={3} />{s.tip}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div aria-live="polite" role="status" className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center px-4">
          <AnimatePresence>
            {toast && (
              <motion.p key={toast} initial={{ opacity: 0, y: 16, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={{ type: "spring", stiffness: 400, damping: 28 }} className="flex items-center gap-2 rounded-full border bg-popover px-4 py-2.5 text-sm font-medium text-popover-foreground shadow-raised">
                <Check className="size-4 text-success" strokeWidth={3} />{toast}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
