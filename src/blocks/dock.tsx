// Dock: a row of app icons that swell as the pointer passes over them, like a
// desktop dock. Each icon's size follows its distance from the pointer through
// a spring, so a sweep across the row rolls a smooth wave. Hovering or
// focusing an icon shows its name; pressing it gives a launch hop and lights
// the running dot below. Icons are real buttons, reachable with Tab.

import { useRef, useState, type ComponentType } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { Calendar, Folder, Image, Mail, MessageCircle, Settings, Trash } from "lucide-react";

import { cn } from "@/lib/cn";

export type DockApp = { id: string; label: string; icon: ComponentType<{ className?: string }>; tint?: string; separated?: boolean };

export type DockProps = {
  apps?: DockApp[];
  /** Resting icon size in px. */
  baseSize?: number;
  /** Size of the icon right under the pointer in px. */
  magnification?: number;
  /** How far (px) the swell reaches either side of the pointer. */
  distance?: number;
  /** Apps that start with a running dot. */
  defaultRunning?: string[];
  onLaunch?: (id: string) => void;
  className?: string;
};

const DEFAULT_APPS: DockApp[] = [
  { id: "files", label: "Files", icon: Folder, tint: "var(--chart-1)" },
  { id: "mail", label: "Mail", icon: Mail, tint: "var(--chart-2)" },
  { id: "calendar", label: "Calendar", icon: Calendar, tint: "var(--chart-5)" },
  { id: "photos", label: "Photos", icon: Image, tint: "var(--chart-4)" },
  { id: "messages", label: "Messages", icon: MessageCircle, tint: "var(--success)" },
  { id: "settings", label: "Settings", icon: Settings, tint: "var(--muted-foreground)" },
  { id: "trash", label: "Trash", icon: Trash, tint: "var(--muted-foreground)", separated: true },
];

function DockIcon({
  app,
  mouseX,
  base,
  mag,
  range,
  running,
  onPress,
}: {
  app: DockApp;
  mouseX: MotionValue<number>;
  base: number;
  mag: number;
  range: number;
  running: boolean;
  onPress: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const tile = useRef<HTMLSpanElement>(null);
  const [hint, setHint] = useState(false);

  const dist = useTransform(mouseX, (x) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r || !Number.isFinite(x)) return range * 2;
    return x - (r.left + r.width / 2);
  });
  const target = useTransform(dist, [-range, 0, range], [base, mag, base]);
  const size = useSpring(target, { stiffness: 420, damping: 30, mass: 0.25 });
  const iconSize = useTransform(size, (s) => s * 0.48);

  const press = () => {
    onPress();
    if (tile.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      animate(tile.current, { y: [0, -18, 0, -7, 0] }, { duration: 0.85, times: [0, 0.3, 0.6, 0.8, 1], ease: "easeOut" });
    }
  };

  const Icon = app.icon;
  const tint = app.tint ?? "var(--primary)";
  return (
    <motion.button
      ref={ref}
      type="button"
      aria-label={app.label}
      onClick={press}
      onPointerEnter={() => setHint(true)}
      onPointerLeave={() => setHint(false)}
      onFocus={() => setHint(true)}
      onBlur={() => setHint(false)}
      style={{ width: size, height: size }}
      className="group relative flex shrink-0 select-none items-end justify-center rounded-[28%] focus-visible:outline-none"
    >
      <AnimatePresence>
        {hint && (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, y: 4, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 2, scale: 0.96 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-none absolute bottom-full mb-2.5 whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-xs font-medium text-popover-foreground shadow-raised"
          >
            {app.label}
          </motion.span>
        )}
      </AnimatePresence>
      <motion.span
        ref={tile}
        className="flex size-full items-center justify-center rounded-[28%] border shadow-card group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50"
        style={{
          background: `linear-gradient(160deg, color-mix(in oklch, ${tint} 14%, var(--card)), color-mix(in oklch, ${tint} 30%, var(--card)))`,
          color: tint,
        }}
      >
        <motion.span style={{ width: iconSize, height: iconSize }} className="flex">
          <Icon className="size-full" />
        </motion.span>
      </motion.span>
      <span
        aria-hidden
        className={cn("absolute -bottom-2 size-1 rounded-full bg-foreground transition-opacity duration-300", running ? "opacity-60" : "opacity-0")}
      />
    </motion.button>
  );
}

export function Dock({ apps = DEFAULT_APPS, baseSize = 38, magnification = 62, distance = 110, defaultRunning = ["files", "mail"], onLaunch, className }: DockProps) {
  const mouseX = useMotionValue(Number.POSITIVE_INFINITY);
  const [running, setRunning] = useState(() => new Set(defaultRunning));

  return (
    <nav
      aria-label="Dock"
      onPointerMove={(e) => mouseX.set(e.clientX)}
      onPointerLeave={() => mouseX.set(Number.POSITIVE_INFINITY)}
      style={{ height: baseSize + 18 }}
      className={cn("flex items-end gap-1.5 rounded-2xl border bg-card/80 px-2 pb-2 shadow-raised backdrop-blur-md", className)}
    >
      {apps.map((app) => (
        <div key={app.id} className="flex items-end gap-1.5">
          {app.separated && <span aria-hidden className="mx-0.5 mb-1 w-px self-stretch bg-border" />}
          <DockIcon
            app={app}
            mouseX={mouseX}
            base={baseSize}
            mag={Math.max(baseSize, magnification)}
            range={distance}
            running={running.has(app.id)}
            onPress={() => {
              if (app.id !== "trash") setRunning((s) => new Set(s).add(app.id));
              onLaunch?.(app.id);
            }}
          />
        </div>
      ))}
    </nav>
  );
}
