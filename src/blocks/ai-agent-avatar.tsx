// AI agent avatar: a glass marble generated from an agent's name. The name is
// hashed into a palette (two hues), blob positions and a tilt, so the same name
// always makes the same marble and a new name makes a new one. Three states
// animate differently: Idle breathes slowly, Working swirls the inner colour and
// pulses a ring, Waiting bobs gently with a soft blinking halo. Shuffle picks a
// new name and the marble spins into its new look. The marble is decorative
// (aria-hidden) beside the name and state text. Reduced motion shows it still.

import { useId, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Dices } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type AvatarState = "Idle" | "Working" | "Waiting";
export const AGENT_NAMES = ["Scout", "Ledger", "Quill", "Relay", "Atlas", "Juniper", "Orbit", "Pixel", "Marlowe", "Sable"];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Deterministic pseudo-random numbers in 0..1 from a seed. */
function rng(seed: number) {
  let a = seed || 1;
  return () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function Marble({ name, state, size = 112 }: { name: string; state: AvatarState; size?: number }) {
  const uid = useId().replace(/:/g, "");
  const p = useMemo(() => {
    const r = rng(hash(name));
    const h1 = Math.floor(r() * 360);
    const h2 = (h1 + 50 + Math.floor(r() * 120)) % 360;
    return {
      h1, h2, tilt: Math.floor(r() * 360),
      blobs: Array.from({ length: 3 }, (_, i) => ({ x: 28 + r() * 44, y: 28 + r() * 44, r: 20 + r() * 16, hue: i % 2 ? h2 : h1, l: 0.72 + r() * 0.1 })),
    };
  }, [name]);
  const working = state === "Working", waiting = state === "Waiting";

  return (
    <motion.div
      key={name}
      aria-hidden
      initial={{ rotate: -90, scale: 0.7, opacity: 0 }}
      animate={waiting ? { rotate: 0, scale: 1, opacity: 1, y: [0, -5, 0] } : { rotate: 0, scale: working ? 1 : [1, 1.035, 1], opacity: 1, y: 0 }}
      transition={
        waiting
          ? { rotate: { type: "spring", stiffness: 160, damping: 14 }, scale: { type: "spring", stiffness: 160, damping: 14 }, y: { duration: 1.6, repeat: Infinity, ease: "easeInOut" } }
          : { rotate: { type: "spring", stiffness: 160, damping: 14 }, opacity: { duration: 0.2 }, scale: working ? { type: "spring", stiffness: 200, damping: 16 } : { duration: 3.2, repeat: Infinity, ease: "easeInOut" } }
      }
      style={{ width: size, height: size }}
      className="relative"
    >
      {working && <motion.span className="absolute -inset-2 rounded-full border-2 border-primary/40" animate={{ scale: [0.96, 1.12], opacity: [0.7, 0] }} transition={{ duration: 1.3, repeat: Infinity, ease: "easeOut" }} />}
      {waiting && <motion.span className="absolute -inset-1.5 rounded-full bg-warning/30 blur-md" animate={{ opacity: [0.2, 0.9, 0.2] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }} />}
      <svg viewBox="0 0 100 100" className="relative size-full drop-shadow-[0_8px_14px_rgba(0,0,0,0.22)]">
        <defs>
          <radialGradient id={`${uid}b`} cx="38%" cy="30%" r="85%">
            <stop offset="0" stopColor={`oklch(0.92 0.06 ${p.h1})`} />
            <stop offset="0.55" stopColor={`oklch(0.7 0.16 ${p.h1})`} />
            <stop offset="1" stopColor={`oklch(0.45 0.16 ${p.h2})`} />
          </radialGradient>
          <radialGradient id={`${uid}s`} cx="50%" cy="50%" r="50%">
            <stop offset="0.7" stopColor="black" stopOpacity="0" />
            <stop offset="1" stopColor="black" stopOpacity="0.3" />
          </radialGradient>
          <filter id={`${uid}f`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7" /></filter>
          <clipPath id={`${uid}c`}><circle cx="50" cy="50" r="48" /></clipPath>
        </defs>
        <circle cx="50" cy="50" r="48" fill={`url(#${uid}b)`} />
        <g clipPath={`url(#${uid}c)`}>
          <motion.g
            style={{ transformOrigin: "50px 50px" }}
            initial={false}
            animate={{ rotate: working ? 360 : p.tilt }}
            transition={working ? { duration: 2.4, repeat: Infinity, ease: "linear" } : { type: "spring", stiffness: 60, damping: 14 }}
            filter={`url(#${uid}f)`}
          >
            {p.blobs.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={`oklch(${b.l} 0.17 ${b.hue})`} opacity={0.85} />)}
          </motion.g>
          <circle cx="50" cy="50" r="48" fill={`url(#${uid}s)`} />
        </g>
        <ellipse cx="34" cy="24" rx="17" ry="9" fill="white" opacity="0.6" transform="rotate(-32 34 24)" />
        <ellipse cx="67" cy="79" rx="14" ry="4.5" fill="white" opacity="0.18" transform="rotate(-20 67 79)" />
        <circle cx="50" cy="50" r="47.5" fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="1" />
      </svg>
    </motion.div>
  );
}

const CAPTION: Record<AvatarState, string> = { Idle: "Ready when you are", Working: "Working on 3 tasks…", Waiting: "Needs your approval" };

export type AiAgentAvatarProps = {
  defaultName?: string;
  defaultState?: AvatarState;
  /** Marble diameter in px. */
  size?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiAgentAvatar({ defaultName = "Scout", defaultState = "Idle", size = 112, corner = 20, sound = true, className }: AiAgentAvatarProps) {
  const [name, setName] = useState(defaultName);
  const [state, setState] = useState<AvatarState>(defaultState);
  const play = (n: Parameters<typeof playSound>[0]) => sound && playSound(n);
  const shuffle = () => {
    play("pop");
    setName((cur) => {
      const pool = AGENT_NAMES.filter((n) => n !== cur);
      return pool[Math.floor(Math.random() * pool.length)];
    });
  };

  return (
    <div style={{ borderRadius: corner }} className={cn("flex w-full max-w-xs flex-col items-center gap-3 border bg-card px-5 pb-4 pt-6 shadow-card", className)}>
      <div className="grid place-items-center" style={{ height: size + 16 }}>
        <Marble name={name} state={state} size={size} />
      </div>
      <div className="text-center" aria-live="polite">
        <div className="text-base font-semibold tracking-tight">{name}</div>
        <div className="text-xs text-muted-foreground">{CAPTION[state]}</div>
      </div>
      <div className="flex w-full items-center gap-2">
        <div role="radiogroup" aria-label="Agent state" className="flex flex-1 rounded-full bg-muted p-0.5">
          {(["Idle", "Working", "Waiting"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={state === s}
              onClick={() => {
                if (s !== state) play("select");
                setState(s);
              }}
              className={cn("relative flex min-h-9 flex-1 items-center justify-center rounded-full text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", state === s ? "text-foreground" : "text-muted-foreground")}
            >
              {state === s && <motion.span layoutId="avatar-state" transition={{ type: "spring", stiffness: 520, damping: 36 }} className="absolute inset-0 rounded-full bg-card shadow-card" />}
              <span className="relative">{s}</span>
            </button>
          ))}
        </div>
        <button type="button" aria-label="Shuffle name" onClick={shuffle} className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-card text-muted-foreground transition-transform hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <Dices className="size-4" />
        </button>
      </div>
    </div>
  );
}
