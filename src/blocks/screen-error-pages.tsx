// Error pages: 404, 500, offline and no-access as four switchable states, each with a small
// character whose eyes follow your pointer and whose scene drifts in parallax as you move
// across the screen (hover on a desktop, touch-drag on a phone). A segmented control at the top
// lets you flip between states (a real tablist with arrow keys). Each state has its own action:
// search from the 404, retry with a spinner and a copyable error ID on the 500, an auto-retry
// countdown on offline, and "Request access" that turns into a confirmation on no-access.
// Reduced motion: the pointer-follow and drifting loops are disabled.

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent as RPE, type ReactNode } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { ArrowLeft, Check, Copy, Home, LoaderCircle, Lock, RotateCw, Search, SendHorizontal, WifiOff } from "lucide-react";

import { cn } from "@/lib/cn";

export type ScreenErrorPagesProps = {
  /** Which page to show first. */
  initial?: "404" | "500" | "offline" | "access";
  /** How far the eyes and scene follow the pointer, 0 to 100. */
  follow?: number;
  className?: string;
};

type Kind = "404" | "500" | "offline" | "access";
const KINDS: { id: Kind; label: string; code: string; title: string; body: string }[] = [
  { id: "404", label: "404", code: "404", title: "This page wandered off", body: "The link may be broken, or the page may have moved. Let’s get you back on track." },
  { id: "500", label: "500", code: "500", title: "Something broke on our end", body: "We’ve been alerted and an engineer is looking at it. Try again in a moment." },
  { id: "offline", label: "Offline", code: "···", title: "You’re offline", body: "Check your connection. Anything you changed is saved on this device and will sync when you’re back." },
  { id: "access", label: "No access", code: "403", title: "This one’s locked", body: "You need permission from the owner to open Q3 Board Deck. Ask for access and we’ll let them know." },
];
const LINKS = ["Dashboard", "Projects", "Help center"];

type Pointer = { x: MotionValue<number>; y: MotionValue<number> };

/** A pair of eyes; pupils slide toward the pointer. */
function Eyes({ p, cx, cy, gap = 14, r = 8, pupil = 4, range = 3.2, ink = "var(--foreground)" }: { p: Pointer; cx: number; cy: number; gap?: number; r?: number; pupil?: number; range?: number; ink?: string }) {
  const px = useTransform(p.x, (v) => v * range);
  const py = useTransform(p.y, (v) => v * range);
  return (
    <g>
      {[-gap, gap].map((d) => (
        <g key={d}>
          <circle cx={cx + d} cy={cy} r={r} fill="var(--background)" stroke={ink} strokeWidth="2" />
          <motion.circle cx={cx + d} cy={cy} r={pupil} fill={ink} style={{ x: px, y: py }} />
        </g>
      ))}
    </g>
  );
}

function Scene({ kind, p, amp }: { kind: Kind; p: Pointer; amp: number }) {
  const sx = useTransform(p.x, (v) => v * -8 * amp);
  const sy = useTransform(p.y, (v) => v * -5 * amp);
  const fx = useTransform(p.x, (v) => v * 14 * amp);
  const fy = useTransform(p.y, (v) => v * 9 * amp);
  const bob = { y: [0, -7, 0] };
  const t = { duration: 3.6, repeat: Infinity, ease: "easeInOut" } as const;
  return (
    <svg viewBox="0 0 320 220" className="h-52 w-auto @md:h-60 @3xl:h-64" fill="none" aria-hidden>
      <motion.g style={{ x: sx, y: sy }}>
        <circle cx="60" cy="60" r="34" fill="var(--accent)" opacity=".7" />
        <circle cx="268" cy="150" r="46" fill="var(--accent)" opacity=".5" />
        {[[250, 40], [40, 150], [284, 90]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill="var(--chart-3)" />)}
      </motion.g>
      <ellipse cx="160" cy="205" rx="70" ry="8" fill="var(--muted)" />
      <motion.g style={{ x: fx, y: fy }}>
        {kind === "404" && (
          <motion.g animate={bob} transition={t}>
            <path d="M110 190v-86a50 50 0 0 1 100 0v86l-17-12-16 12-17-12-17 12-16-12-17 12Z" fill="var(--card)" stroke="var(--primary)" strokeWidth="4" strokeLinejoin="round" />
            <Eyes p={p} cx={160} cy={96} gap={17} r={10} pupil={5} range={4.5} />
            <ellipse cx="160" cy="124" rx="9" ry="6" fill="var(--primary)" opacity=".85" />
            <circle cx="130" cy="116" r="6" fill="var(--chart-4)" opacity=".35" /><circle cx="190" cy="116" r="6" fill="var(--chart-4)" opacity=".35" />
            <path d="M232 70 252 50M236 56l12 12" stroke="var(--muted-foreground)" strokeWidth="3" strokeLinecap="round" />
            <text x="244" y="48" fontSize="26" fontWeight="700" fill="var(--primary)">?</text>
          </motion.g>
        )}
        {kind === "500" && (
          <g>
            <rect x="104" y="64" width="112" height="124" rx="16" fill="var(--card)" stroke="var(--destructive)" strokeWidth="4" />
            {[84, 116, 148].map((y) => <g key={y}><rect x="120" y={y} width="80" height="22" rx="7" fill="var(--muted)" /><circle cx="134" cy={y + 11} r="3.5" fill={y === 116 ? "var(--destructive)" : "var(--success)"} /></g>)}
            <Eyes p={p} cx={160} cy={127} gap={14} r={7} pupil={3.4} range={3} />
            <motion.g animate={{ opacity: [1, 0, 1, 0, 1], scale: [1, 1.2, 1, 1.15, 1] }} transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 1.6 }} style={{ transformOrigin: "214px 66px" }}>
              <path d="m214 38-14 22h14l-10 22 24-30h-14l10-14Z" fill="var(--warning)" stroke="var(--foreground)" strokeWidth="2.5" strokeLinejoin="round" />
            </motion.g>
            <motion.path d="M100 66c-8-10-4-18 4-24" stroke="var(--muted-foreground)" strokeWidth="3.5" strokeLinecap="round" animate={{ opacity: [0, 0.8, 0], y: [4, -10] }} transition={{ duration: 2.2, repeat: Infinity }} />
          </g>
        )}
        {kind === "offline" && (
          <motion.g animate={bob} transition={t}>
            <path d="M104 150a30 30 0 0 1 4-60 44 44 0 0 1 84-8 34 34 0 0 1 8 68H104Z" fill="var(--card)" stroke="var(--primary)" strokeWidth="4" strokeLinejoin="round" />
            <Eyes p={p} cx={160} cy={116} gap={16} r={9} pupil={4.4} range={3.8} />
            <path d="M148 140c8-5 16-5 24 0" stroke="var(--primary)" strokeWidth="3.5" strokeLinecap="round" />
            <motion.path d="M160 168l0 0" stroke="var(--destructive)" strokeWidth="1" />
            <g stroke="var(--destructive)" strokeWidth="4.5" strokeLinecap="round" fill="none">
              <path d="M126 176a50 50 0 0 1 68 0M138 189a32 32 0 0 1 44 0" opacity=".6" strokeDasharray="3 8" />
              <path d="M230 52 262 84M262 52 230 84" />
            </g>
          </motion.g>
        )}
        {kind === "access" && (
          <motion.g animate={bob} transition={t}>
            <motion.path d="M124 98V80a36 36 0 0 1 72 0v18" stroke="var(--primary)" strokeWidth="9" strokeLinecap="round" animate={{ y: [0, -3, 0] }} transition={{ duration: 2, repeat: Infinity }} />
            <rect x="106" y="96" width="108" height="86" rx="18" fill="var(--primary)" />
            <Eyes p={p} cx={160} cy={130} gap={16} r={9} pupil={4.4} range={3.8} ink="var(--foreground)" />
            <path d="M152 156h16" stroke="var(--primary-foreground)" strokeWidth="3.5" strokeLinecap="round" />
            <g transform="translate(236 128) rotate(24)"><circle cx="0" cy="0" r="9" fill="none" stroke="var(--warning)" strokeWidth="4" /><path d="M9 0h28M28 0v9M20 0v7" stroke="var(--warning)" strokeWidth="4" strokeLinecap="round" /></g>
          </motion.g>
        )}
      </motion.g>
    </svg>
  );
}

function Btn({ children, onClick, primary, disabled, icon }: { children: ReactNode; onClick?: () => void; primary?: boolean; disabled?: boolean; icon?: ReactNode }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.97 }} whileHover={{ y: -1 }} onClick={onClick} disabled={disabled} className={cn("flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-medium shadow-card transition-[filter,background-color] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default", primary ? "bg-primary text-primary-foreground hover:brightness-110" : "border bg-card hover:bg-muted")}>
      {icon}{children}
    </motion.button>
  );
}

export function ScreenErrorPages({ initial = "404", follow = 70, className }: ScreenErrorPagesProps) {
  const uid = useId();
  const reduce = useReducedMotion();
  const [kind, setKind] = useState<Kind>(initial);
  const [query, setQuery] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [asked, setAsked] = useState(false);
  const [count, setCount] = useState(12);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const p: Pointer = { x: useSpring(mx, { stiffness: 140, damping: 18 }), y: useSpring(my, { stiffness: 140, damping: 18 }) };
  const amp = reduce ? 0 : follow / 100;
  const onMove = (e: RPE<HTMLElement>) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2)) * (follow / 100));
    my.set(Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2)) * (follow / 100));
  };
  const onLeave = () => { mx.set(0); my.set(0); };

  // reset per-page state when switching, and run the offline auto-retry countdown
  useEffect(() => { setRetrying(false); setAsked(false); setCount(12); setCopied(false); }, [kind]);
  useEffect(() => {
    if (kind !== "offline" || retrying) return;
    if (count <= 0) { setRetrying(true); const t = window.setTimeout(() => { setRetrying(false); setCount(12); }, 1400); timers.current.push(t); return; }
    const t = window.setTimeout(() => setCount((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [kind, count, retrying]);

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const retry = () => { setRetrying(true); later(() => setRetrying(false), 1500); };
  const copy = () => { void navigator.clipboard?.writeText("req_7f3a91c2e8").catch(() => {}); setCopied(true); later(() => setCopied(false), 1600); };
  const ask = () => { setRetrying(true); later(() => { setRetrying(false); setAsked(true); }, 1100); };

  const k = KINDS.find((x) => x.id === kind)!;
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = KINDS.findIndex((x) => x.id === kind);
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const d = e.key === "ArrowRight" ? (rtl ? -1 : 1) : e.key === "ArrowLeft" ? (rtl ? 1 : -1) : 0;
    if (!d && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const n = e.key === "Home" ? 0 : e.key === "End" ? KINDS.length - 1 : (i + d + KINDS.length) % KINDS.length;
    setKind(KINDS[n].id);
    tabs.current[n]?.focus();
  };

  return (
    <div onPointerMove={onMove} onPointerLeave={onLeave} className={cn("relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground", className)}>
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 py-3 @md:px-6">
        <span className="text-[15px] font-semibold tracking-tight">Lumen</span>
        <div role="tablist" aria-label="Error page" onKeyDown={onKey} className="flex rounded-xl border bg-card p-1 shadow-card">
          {KINDS.map((x, i) => (
            <button key={x.id} ref={(el) => { tabs.current[i] = el; }} id={`${uid}-t-${x.id}`} role="tab" type="button" aria-selected={kind === x.id} aria-controls={`${uid}-panel`} tabIndex={kind === x.id ? 0 : -1} onClick={() => setKind(x.id)} className={cn("relative h-9 rounded-lg px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 @md:px-3.5", kind === x.id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
              {kind === x.id && <motion.span layoutId={`${uid}-seg`} className="absolute inset-0 rounded-lg bg-muted" transition={{ type: "spring", stiffness: 440, damping: 34 }} />}
              <span className="relative">{x.label}</span>
            </button>
          ))}
        </div>
      </header>

      <main className="relative flex flex-1 items-center justify-center overflow-auto px-5 pb-10">
        {/* oversized code behind the scene */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={`${kind}-code`} aria-hidden initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute select-none text-[11rem] font-black leading-none tracking-tighter text-muted/70 @md:text-[16rem] @5xl:text-[22rem]">{k.code}</motion.span>
        </AnimatePresence>

        <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-t-${kind}`} className="relative z-10 w-full max-w-[30rem] text-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={kind} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ type: "spring", stiffness: 320, damping: 28 }} className="flex flex-col items-center">
              <Scene kind={kind} p={p} amp={amp} />
              <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-primary">{kind === "offline" ? "No connection" : `Error ${k.code}`}</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight @md:text-3xl">{k.title}</h1>
              <p className="mt-2.5 max-w-sm text-[15px] leading-relaxed text-muted-foreground">{k.body}</p>

              {kind === "404" && (
                <>
                  <form role="search" onSubmit={(e) => e.preventDefault()} className="relative mt-6 w-full max-w-sm">
                    <label className="sr-only" htmlFor={`${uid}-q`}>Search the site</label>
                    <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input id={`${uid}-q`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search for a page…" className="h-11 w-full rounded-xl border bg-card ps-10 pe-3 text-[15px] shadow-card outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30" />
                  </form>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Btn primary icon={<Home className="size-[18px]" />}>Back to home</Btn>
                    {LINKS.slice(0, 2).map((l) => <button key={l} type="button" className="h-11 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">{l}</button>)}
                  </div>
                </>
              )}

              {kind === "500" && (
                <>
                  <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                    <Btn primary onClick={retry} disabled={retrying} icon={retrying ? <LoaderCircle className="size-[18px] motion-safe:animate-spin" /> : <RotateCw className="size-[18px]" />}>{retrying ? "Retrying…" : "Try again"}</Btn>
                    <Btn icon={<ArrowLeft className="size-[18px] rtl:-scale-x-100" />}>Go back</Btn>
                  </div>
                  <button type="button" onClick={copy} className="mt-5 flex h-10 items-center gap-2 rounded-lg border bg-card px-3 font-mono text-xs text-muted-foreground shadow-card transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" aria-label="Copy error ID req_7f3a91c2e8">
                    <span dir="ltr">req_7f3a91c2e8</span>{copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
                  </button>
                </>
              )}

              {kind === "offline" && (
                <div className="mt-6 flex w-full flex-col items-center gap-3">
                  <Btn primary onClick={retry} disabled={retrying} icon={retrying ? <LoaderCircle className="size-[18px] motion-safe:animate-spin" /> : <WifiOff className="size-[18px]" />}>{retrying ? "Reconnecting…" : "Retry now"}</Btn>
                  <p aria-live="off" className="text-[13px] text-muted-foreground">{retrying ? "Checking your connection…" : <>Retrying automatically in <span className="tabular-nums font-medium text-foreground">{count}s</span></>}</p>
                  <div className="mt-1 w-full max-w-sm rounded-2xl border bg-card p-3 text-start shadow-card">
                    <p className="px-1.5 pb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Available offline</p>
                    {["Weekly planning", "Design review notes", "Roadmap 2027"].map((n) => <button key={n} type="button" className="flex h-10 w-full items-center rounded-lg px-1.5 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">{n}</button>)}
                  </div>
                </div>
              )}

              {kind === "access" && (
                <div className="mt-6 flex w-full flex-col items-center gap-3">
                  <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-start shadow-card">
                    <span className="flex size-9 items-center justify-center rounded-full bg-chart-2 text-xs font-semibold text-primary-foreground">MR</span>
                    <span className="text-sm"><span className="block font-medium">Maya Reyes</span><span className="block text-xs text-muted-foreground">Owner · usually replies within an hour</span></span>
                  </div>
                  <AnimatePresence mode="wait" initial={false}>
                    {asked ? (
                      <motion.p key="ok" role="status" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex h-11 items-center gap-2 text-[15px] font-medium text-success"><Check className="size-5" strokeWidth={3} />Request sent to Maya</motion.p>
                    ) : (
                      <motion.div key="go" exit={{ opacity: 0 }} className="flex flex-wrap justify-center gap-2.5">
                        <Btn primary onClick={ask} disabled={retrying} icon={retrying ? <LoaderCircle className="size-[18px] motion-safe:animate-spin" /> : <SendHorizontal className="size-[18px] rtl:-scale-x-100" />}>{retrying ? "Sending…" : "Request access"}</Btn>
                        <Btn icon={<Lock className="size-[18px]" />}>Switch account</Btn>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
