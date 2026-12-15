// Voice chat: the call screen of a voice assistant. Press the orb (or Start)
// and it connects, then breathes with the conversation: it gathers inward
// while it listens, wobbles while it thinks and swells with each syllable
// while it speaks. The caption below follows along. Mute and End are real
// <button>s, and the state is announced through a polite live region. The
// audio is simulated; the level loop pauses offscreen and holds still under
// reduced motion.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { Mic, MicOff, PhoneOff } from "lucide-react";

import { cn } from "@/lib/cn";

type Phase = "idle" | "connecting" | "listening" | "thinking" | "speaking";

export type VoiceChatProps = {
  agent?: string;
  /** The exchange to play out, alternating you / assistant. */
  script?: string[];
  /** How strongly the orb reacts to the voice, 0 to 100. */
  sensitivity?: number;
  /** Orb colour. */
  tone?: "primary" | "chart-2" | "chart-4";
  /** How lively the orb is, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const DEFAULT_SCRIPT = [
  "Can you move my 3 pm with Priya to tomorrow?",
  "Done. Tomorrow at 3 pm works for both of you, and I've let her know.",
  "Great, and remind me to bring the Q3 deck.",
  "I'll remind you at 2:45 tomorrow to bring the Q3 deck.",
];

const LABEL: Record<Phase, string> = { idle: "Tap to talk", connecting: "Connecting…", listening: "Listening", thinking: "Thinking…", speaking: "Speaking" };

export function VoiceChat({ agent = "Atlas", script = DEFAULT_SCRIPT, sensitivity = 55, tone = "primary", bounce = 45, className }: VoiceChatProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [line, setLine] = useState(0);
  const [muted, setMuted] = useState(false);
  const reduce = useReducedMotion();

  // The conversation timeline.
  useEffect(() => {
    if (phase === "idle") return;
    const words = (script[line % script.length] ?? "").split(" ").length;
    const next: Record<Exclude<Phase, "idle">, [Phase, number]> = {
      connecting: ["listening", 1100],
      listening: ["thinking", 700 + words * 260],
      thinking: ["speaking", 900],
      speaking: ["listening", 600 + words * 280],
    };
    const [to, ms] = next[phase];
    if (phase === "listening" && muted) return; // nothing to hear while muted
    const id = window.setTimeout(() => {
      if (phase === "listening" || phase === "speaking") setLine((l) => l + 1);
      setPhase(to);
    }, ms);
    return () => window.clearTimeout(id);
  }, [phase, line, muted, script]);

  // A simulated voice level, sampled each frame while on screen.
  const root = useRef<HTMLDivElement>(null);
  const level = useMotionValue(0);
  const smooth = useSpring(level, { stiffness: 300, damping: 18 - bounce * 0.1 });
  useEffect(() => {
    if (reduce || phase === "idle") {
      level.set(0);
      return;
    }
    let frame = 0;
    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(tick);
    });
    if (root.current) io.observe(root.current);
    const tick = (t: number) => {
      frame = 0;
      if (!visible) return;
      const s = t / 1000;
      let v = 0;
      if (phase === "speaking") v = Math.max(0, Math.sin(s * 9) * 0.5 + Math.sin(s * 23) * 0.3 + 0.35) * Math.abs(Math.sin(s * 2.1));
      else if (phase === "listening" && !muted) v = Math.max(0, Math.sin(s * 7) * 0.25 + Math.sin(s * 17) * 0.15 + 0.15);
      else if (phase === "thinking" || phase === "connecting") v = 0.12 + Math.sin(s * 4) * 0.08;
      level.set(v);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
    };
  }, [phase, muted, reduce, level]);

  const k = sensitivity / 100;
  const scale = useTransform(smooth, (v) => (phase === "listening" ? 0.92 : 1) + v * 0.35 * k);
  const halo = useTransform(smooth, (v) => 1.05 + v * 0.7 * k);
  const haloOpacity = useTransform(smooth, (v) => 0.15 + v * 0.45);

  const color = `var(--${tone})`;
  const active = phase !== "idle";
  const caption = phase === "idle" ? `Talk to ${agent}` : phase === "connecting" ? "" : script[(phase === "thinking" ? line - 1 : line) % script.length];
  const speaker = line % 2 === 0 ? "You" : agent;

  const start = () => {
    if (active) return;
    setLine(0);
    setMuted(false);
    setPhase("connecting");
  };
  const end = () => setPhase("idle");
  const round = "flex size-11 items-center justify-center rounded-full border bg-card shadow-card transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div ref={root} className={cn("flex w-72 flex-col items-center gap-3", className)}>
      <button
        type="button"
        onClick={start}
        aria-label={active ? `${agent} is ${LABEL[phase].replace("…", "").toLowerCase()}` : `Start talking to ${agent}`}
        aria-disabled={active}
        className="relative flex size-24 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <motion.span aria-hidden className="absolute inset-2 rounded-full blur-xl" style={{ background: color, scale: halo, opacity: active ? haloOpacity : 0.12 }} />
        <motion.span
          aria-hidden
          className="relative size-20 overflow-hidden rounded-full shadow-raised"
          style={{ scale, background: `radial-gradient(circle at 35% 30%, color-mix(in oklch, ${color} 35%, var(--background)), ${color} 55%, color-mix(in oklch, ${color} 70%, var(--foreground)))` }}
          animate={{ rotate: phase === "thinking" && !reduce ? 360 : 0 }}
          transition={phase === "thinking" ? { duration: 2.4, ease: "linear", repeat: Infinity } : { duration: 0.5 }}
        >
          {/* Two drifting highlights give the orb some depth. */}
          <span className="absolute -start-2 top-2 size-12 rounded-full bg-background/30 blur-md motion-safe:animate-pulse" />
          <span className="absolute -bottom-3 end-0 size-10 rounded-full blur-md" style={{ background: "var(--chart-2)", opacity: 0.45 }} />
        </motion.span>
      </button>

      <div aria-live="polite" className="flex h-[3.25rem] w-full flex-col items-center text-center">
        <span className="text-xs font-medium text-muted-foreground">{active && phase !== "connecting" && phase !== "thinking" ? `${speaker} · ${LABEL[phase]}` : LABEL[phase]}</span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={`${phase === "thinking" ? line - 1 : line}-${phase === "idle"}`}
            className="line-clamp-2 text-sm leading-snug"
            initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
            animate={{ opacity: phase === "thinking" ? 0.45 : 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
            transition={{ duration: 0.25 }}
          >
            {caption}
          </motion.p>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {active && (
          <motion.div
            className="flex gap-3"
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
          >
            <motion.button type="button" aria-pressed={muted} aria-label={muted ? "Unmute microphone" : "Mute microphone"} onClick={() => setMuted((m) => !m)} whileTap={{ scale: 0.88 }} className={cn(round, muted && "bg-muted text-destructive")}>
              {muted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            </motion.button>
            <motion.button type="button" aria-label="End conversation" onClick={end} whileTap={{ scale: 0.88 }} className={cn(round, "border-transparent bg-destructive text-primary-foreground")}>
              <PhoneOff className="size-4" />
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
