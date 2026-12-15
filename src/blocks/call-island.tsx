// Call island: an incoming-call live activity. While ringing, the pill shows
// the caller with a pulsing ring and a wiggling handset; press it to open the
// full call card with Decline and Accept. Accepting morphs it into an ongoing
// call with a running timer and mute / speaker / end controls (collapse it to
// a slim pill with the timer); declining or ending shrinks it away with a
// brief "Call ended". The island is a button with aria-expanded (Escape
// collapses it); state changes are announced through a live region.

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Mic, MicOff, Phone, PhoneOff, Volume2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type CallIslandProps = {
  caller?: { name: string; label: string };
  /** Open the full card as soon as the call rings. */
  autoExpand?: boolean;
  /** Spring liveliness of the morph, 0 to 100. */
  bounce?: number;
  /** Corner radius of the expanded card in px. */
  corner?: number;
  onEnd?: (answered: boolean) => void;
  className?: string;
};

type Phase = "ringing" | "active" | "ended";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

function Avatar({ name, size, ringing }: { name: string; size: number; ringing: boolean }) {
  return (
    <span className="relative flex shrink-0" style={{ width: size, height: size }}>
      {ringing && <span className="absolute inset-0 rounded-full bg-success/50 motion-safe:animate-ping" />}
      <span
        className="relative flex size-full items-center justify-center rounded-full font-semibold text-primary-foreground"
        style={{ fontSize: size * 0.38, background: "linear-gradient(140deg, var(--chart-4), var(--chart-1))" }}
      >
        {initials(name)}
      </span>
    </span>
  );
}

export function CallIsland({ caller = { name: "Maya Chen", label: "mobile" }, autoExpand = false, bounce = 35, corner = 38, onEnd, className }: CallIslandProps) {
  const [phase, setPhase] = useState<Phase>("ringing");
  const [expanded, setExpanded] = useState(autoExpand);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);

  useEffect(() => {
    if (phase !== "active") return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const accept = () => {
    setPhase("active");
    setSeconds(0);
  };
  const end = () => {
    onEnd?.(phase === "active");
    setPhase("ended");
    setExpanded(false);
  };

  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.45 };
  const fade = {
    initial: { opacity: 0, scale: 0.92, filter: "blur(6px)" },
    animate: { opacity: 1, scale: 1, filter: "blur(0px)", transition: { ...spring, delay: 0.05 } },
    exit: { opacity: 0, scale: 0.92, filter: "blur(6px)", transition: { duration: 0.14 } },
  };
  const size =
    phase === "ended"
      ? { width: 132, height: 36, borderRadius: 18 }
      : expanded
        ? { width: 316, height: phase === "active" ? 128 : 92, borderRadius: corner }
        : { width: 212, height: 36, borderRadius: 18 };
  const round = "pointer-events-auto relative z-10 flex size-11 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60";
  const status = phase === "ringing" ? `Incoming call from ${caller.name}` : phase === "active" ? `On a call with ${caller.name}, ${fmt(seconds)}` : "Call ended";

  return (
    <motion.div
      initial={false}
      animate={size}
      transition={spring}
      onKeyDown={(e) => e.key === "Escape" && setExpanded(false)}
      className={cn("relative overflow-hidden bg-foreground text-background shadow-raised", className)}
    >
      <span className="sr-only" aria-live="polite">{phase === "active" ? `On a call with ${caller.name}` : status}</span>
      {phase !== "ended" && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={`${status}. ${expanded ? "Collapse" : "Expand"}`}
          onClick={() => setExpanded((x) => !x)}
          className="absolute inset-0 rounded-[inherit] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/60"
        />
      )}
      <AnimatePresence initial={false}>
        {phase === "ended" ? (
          <motion.div key="end" {...fade} className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1.5 text-xs font-semibold text-destructive">
            <PhoneOff className="size-3.5" />
            Call ended
          </motion.div>
        ) : !expanded ? (
          <motion.div key={`c-${phase}`} {...fade} className="pointer-events-none absolute inset-0 flex items-center justify-between ps-1.5 pe-3 text-xs font-semibold">
            <span className="flex min-w-0 items-center gap-2">
              <Avatar name={caller.name} size={26} ringing={phase === "ringing"} />
              <span className="truncate">{phase === "ringing" ? caller.name.split(" ")[0] : ""}</span>
            </span>
            {phase === "ringing" ? (
              <motion.span className="text-success" animate={{ rotate: [0, -14, 14, -10, 10, 0, 0] }} transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}>
                <Phone className="size-4 fill-current" />
              </motion.span>
            ) : (
              <span className="flex items-center gap-1.5 text-success">
                <Phone className="size-3.5 fill-current" />
                <span dir="ltr" className="tabular-nums">{fmt(seconds)}</span>
              </span>
            )}
          </motion.div>
        ) : (
          <motion.div key={`e-${phase}`} {...fade} className="pointer-events-none absolute inset-0 flex flex-col justify-center gap-3 px-4">
            <div className="flex items-center gap-3">
              <Avatar name={caller.name} size={44} ringing={phase === "ringing"} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-xs text-background/60">{phase === "ringing" ? caller.label : <span dir="ltr" className="tabular-nums">{fmt(seconds)}</span>}</span>
                <span className="truncate text-base font-semibold">{caller.name}</span>
              </span>
              {phase === "ringing" && (
                <>
                  <button type="button" aria-label="Decline" onClick={end} className={cn(round, "bg-destructive text-primary-foreground hover:bg-destructive/85")}>
                    <PhoneOff className="size-5" />
                  </button>
                  <button type="button" aria-label="Accept" onClick={accept} className={cn(round, "bg-success text-primary-foreground hover:bg-success/85")}>
                    <Phone className="size-5 fill-current" />
                  </button>
                </>
              )}
            </div>
            {phase === "active" && (
              <div className="flex items-center justify-between">
                <button type="button" aria-label="Mute" aria-pressed={muted} onClick={() => setMuted((m) => !m)} className={cn(round, muted ? "bg-background text-foreground" : "bg-background/15")}>
                  {muted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
                </button>
                <button type="button" aria-label="Speaker" aria-pressed={speaker} onClick={() => setSpeaker((s) => !s)} className={cn(round, speaker ? "bg-background text-foreground" : "bg-background/15")}>
                  <Volume2 className="size-5" />
                </button>
                <button type="button" aria-label="End call" onClick={end} className={cn(round, "w-20 bg-destructive text-primary-foreground hover:bg-destructive/85")}>
                  <PhoneOff className="size-5" />
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
