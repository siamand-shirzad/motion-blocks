// Profile card: a person's card that tilts toward the pointer in 3D. The
// avatar and name float a little above the surface so they shift against the
// banner as the card turns, and an optional glare follows the pointer like a
// light on glossy paper. Leaving the card springs it flat. The Follow button
// toggles to Following with a check. Tilt is switched off when the user
// prefers reduced motion. The tilt follows the physical pointer, so it reads
// the same in RTL; the text inside uses logical layout.

import { useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { Check, MapPin, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type Profile = { name: string; title: string; location: string; bio: string; stats: { label: string; value: string }[] };

export type ProfileCardProps = {
  profile?: Profile;
  /** Maximum tilt in degrees. */
  tilt?: number;
  /** Show the moving light reflection. */
  glare?: boolean;
  /** Corner radius in px. */
  corner?: number;
  defaultFollowing?: boolean;
  onFollowChange?: (following: boolean) => void;
  className?: string;
};

const DEFAULT_PROFILE: Profile = {
  name: "Maya Chen",
  title: "Product designer",
  location: "Lisbon",
  bio: "Designing calm tools for busy teams.",
  stats: [
    { label: "Projects", value: "128" },
    { label: "Followers", value: "4.2k" },
    { label: "Following", value: "312" },
  ],
};

export function ProfileCard({ profile = DEFAULT_PROFILE, tilt = 10, glare = true, corner = 22, defaultFollowing = false, onFollowChange, className }: ProfileCardProps) {
  const reduce = useReducedMotion();
  const [following, setFollowing] = useState(defaultFollowing);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const [hovering, setHovering] = useState(false);

  const springCfg = { stiffness: 220, damping: 20, mass: 0.6 };
  const rotateX = useSpring(useTransform(py, [0, 1], [tilt, -tilt]), springCfg);
  const rotateY = useSpring(useTransform(px, [0, 1], [-tilt, tilt]), springCfg);
  const gx = useTransform(px, (v) => `${v * 100}%`);
  const gy = useTransform(py, (v) => `${v * 100}%`);
  const light = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, color-mix(in oklch, var(--card) 55%, transparent), transparent 55%)`;

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const reset = () => {
    setHovering(false);
    px.set(0.5);
    py.set(0.5);
  };

  const initials = profile.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2);

  return (
    <div style={{ perspective: 900 }} className={cn("w-72", className)}>
      <motion.div
        onPointerMove={onMove}
        onPointerEnter={() => setHovering(true)}
        onPointerLeave={reset}
        style={{ rotateX: reduce ? 0 : rotateX, rotateY: reduce ? 0 : rotateY, borderRadius: corner, transformStyle: "preserve-3d" }}
        className="relative border bg-card shadow-raised"
      >
        <div
          aria-hidden
          style={{ borderTopLeftRadius: corner - 1, borderTopRightRadius: corner - 1, background: "linear-gradient(120deg, var(--chart-1), var(--chart-4) 60%, var(--chart-3))" }}
          className="h-16"
        />
        <div className="px-5 pb-5" style={{ transformStyle: "preserve-3d" }}>
          <div className="-mt-9 flex items-end justify-between" style={{ transform: "translateZ(40px)" }}>
            <span className="flex size-[72px] items-center justify-center rounded-full bg-accent text-xl font-semibold text-accent-foreground ring-4 ring-card">{initials}</span>
            <motion.button
              type="button"
              aria-pressed={following}
              onClick={() => {
                setFollowing(!following);
                onFollowChange?.(!following);
              }}
              whileTap={{ scale: 0.94 }}
              layout
              transition={{ type: "spring", bounce: 0.3, visualDuration: 0.3 }}
              className={cn(
                "mb-1 flex h-10 items-center gap-1.5 overflow-hidden rounded-full px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                following ? "border bg-card text-foreground" : "bg-primary text-primary-foreground",
              )}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={String(following)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="flex items-center gap-1.5">
                  {following ? <Check className="size-4" /> : <Plus className="size-4" />}
                  {following ? "Following" : "Follow"}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
          <div className="mt-3" style={{ transform: "translateZ(24px)" }}>
            <p className="text-base font-semibold">{profile.name}</p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              {profile.title} · <MapPin className="size-3" /> {profile.location}
            </p>
            <p className="mt-2 text-sm leading-snug text-muted-foreground">{profile.bio}</p>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2 border-t pt-3" style={{ transform: "translateZ(12px)" }}>
            {profile.stats.map((s) => (
              <div key={s.label} className="flex flex-col">
                <dt className="order-2 text-[11px] text-muted-foreground">{s.label}</dt>
                <dd className="text-sm font-semibold tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {glare && !reduce && (
          <motion.div
            aria-hidden
            animate={{ opacity: hovering ? 1 : 0 }}
            transition={{ duration: 0.3 }}
            style={{ background: light, borderRadius: corner, mixBlendMode: "soft-light" }}
            className="pointer-events-none absolute inset-0"
          />
        )}
      </motion.div>
    </div>
  );
}
