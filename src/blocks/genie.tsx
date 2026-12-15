// Genie: a window that pours itself into its dock icon when you press the
// yellow minimize button, like the classic desktop effect. The window is cut
// into thin horizontal slices; each slice shrinks toward the icon on its own
// slightly delayed spring, bottom first, so the window bends into a funnel as
// it drains. Pressing the dock icon pours it back out, top first. Both are real
// buttons. At rest there is one real window; the slices exist only while it is
// in flight or minimized and are inert and hidden from screen readers. Focus
// moves to whichever button brings it back.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Calendar, EighthNotes, Mail, NotebookPen } from "lucide-react";

import { cn } from "@/lib/cn";

export type GenieProps = {
  title?: string;
  children?: ReactNode;
  /** Number of slices the window is cut into; more is smoother and heavier. */
  slices?: number;
  /** Time for one slice to travel, in ms. */
  duration?: number;
  /** Spread of start times from the first slice to the last, as % of the duration. */
  stagger?: number;
  defaultMinimized?: boolean;
  className?: string;
};

const WIN_W = 248;
const WIN_H = 152;
const ICON = 40;

function DefaultContent() {
  return (
    <div className="space-y-1.5 px-4 py-3 text-xs">
      <p className="text-sm font-semibold">Weekly sync</p>
      <p className="text-muted-foreground">Thu, 10:30 · Design + Eng</p>
      <ul className="space-y-1 ps-4 [list-style:disc]">
        <li>Ship the new onboarding flow</li>
        <li>Review empty states with Maya</li>
        <li>Pick a date for the beta launch</li>
      </ul>
    </div>
  );
}

export function Genie({ title = "Notes", children = <DefaultContent />, slices = 18, duration = 520, stagger = 55, defaultMinimized = false, className }: GenieProps) {
  const [done, setDone] = useState(defaultMinimized);
  const stage = useRef<HTMLDivElement>(null);
  const win = useRef<HTMLDivElement>(null);
  const icon = useRef<HTMLButtonElement>(null);
  const minimizeBtn = useRef<HTMLButtonElement>(null);
  const [target, setTarget] = useState({ dx: 0, dy: 200 });

  const measure = () => {
    const w = win.current?.getBoundingClientRect();
    const i = icon.current?.getBoundingClientRect();
    if (!w || !i) return;
    setTarget({ dx: i.left + i.width / 2 - (w.left + w.width / 2), dy: i.top + (i.height - ICON) / 2 + 4 - w.top });
  };
  useLayoutEffect(measure, []);
  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const n = Math.max(4, Math.round(slices));
  const sh = WIN_H / n;
  const dur = duration / 1000;
  const spread = (dur * stagger) / 100;
  const iconSlice = (ICON - 8) / n;

  // "open": the real window. Any other phase: decorative slices only (hidden from assistive tech).
  const [phase, setPhase] = useState<"open" | "minimizing" | "minimized" | "restoring">(defaultMinimized ? "minimized" : "open");
  const minimized = phase === "minimizing" || phase === "minimized";
  const toggle = (next: boolean) => {
    measure();
    setDone(false);
    setPhase(next ? "minimizing" : "restoring");
  };
  const finished = () => {
    if (phase === "minimizing") {
      setPhase("minimized");
      setDone(true);
      icon.current?.focus();
    } else if (phase === "restoring") setPhase("open");
  };
  // Focus returns to the minimize button once the real window is back.
  const restored = useRef(false);
  useEffect(() => {
    if (phase === "restoring") restored.current = true;
    if (phase === "open" && restored.current) {
      restored.current = false;
      minimizeBtn.current?.focus();
    }
  }, [phase]);

  const dock = [
    { key: "mail", label: "Mail", Icon: Mail, tone: 1 },
    { key: "cal", label: "Calendar", Icon: Calendar, tone: 5 },
    { key: "notes", label: title, Icon: NotebookPen, tone: 3, mine: true },
    { key: "music", label: "Music", Icon: EighthNotes, tone: 4 },
  ];

  const chrome = (live: boolean) => (
    <div className="flex h-8 items-center gap-1.5 border-b bg-muted/60 px-3">
      <span className="size-3 rounded-full bg-destructive" />
      {live ? (
        <button
          ref={minimizeBtn}
          type="button"
          aria-label={`Minimize ${title}`}
          onClick={() => toggle(true)}
          className="relative size-3 rounded-full bg-warning outline-none before:absolute before:-inset-3.5 before:content-[''] focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      ) : (
        <span className="size-3 rounded-full bg-warning" />
      )}
      <span className="size-3 rounded-full bg-success" />
      <span className="flex-1 text-center text-[11px] font-medium text-muted-foreground">{title}</span>
      <span className="w-12" />
    </div>
  );
  const shut = { scaleX: (ICON - 8) / WIN_W, scaleY: iconSlice / sh, opacity: 0 };

  return (
    <div ref={stage} className={cn("flex flex-col items-center gap-5", className)}>
      <div className="relative" style={{ width: WIN_W, height: WIN_H }}>
        <div ref={win} className="absolute inset-0" />
        {phase === "open" ? (
          <section aria-label={title} className="absolute inset-0 overflow-hidden rounded-xl border bg-card shadow-raised">
            {chrome(true)}
            {children}
          </section>
        ) : (
          <div aria-hidden inert className="absolute inset-0">
            {Array.from({ length: n }, (_, i) => {
              // Slices nearer the icon set off sooner, which bends the window into a funnel mid-flight.
              const delay = minimized ? ((n - 1 - i) / (n - 1)) * spread : (i / (n - 1)) * spread;
              const away = { x: target.dx, y: target.dy + i * iconSlice - i * sh, ...shut };
              return (
                <motion.div
                  key={i}
                  className="absolute inset-x-0 overflow-hidden"
                  style={{ top: i * sh, height: sh + 0.6, originY: 0 }}
                  initial={phase === "minimizing" ? { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1 } : away}
                  animate={minimized ? away : { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1 }}
                  transition={{
                    default: { duration: dur, delay, ease: minimized ? [0.55, 0, 0.75, 0.4] : [0.2, 0.7, 0.3, 1] },
                    opacity: minimized ? { duration: 0.12, delay: delay + dur * 0.85 } : { duration: 0.08, delay },
                  }}
                  onAnimationComplete={i === (minimized ? 0 : n - 1) ? finished : undefined}
                >
                  {/* Every slice shows the whole window, shifted up so only its own strip shows. */}
                  <div className="absolute inset-x-0 overflow-hidden rounded-xl border bg-card shadow-raised" style={{ top: -i * sh, height: WIN_H }}>
                    {chrome(false)}
                    {children}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-end gap-2 rounded-2xl border bg-card/80 p-2 shadow-raised backdrop-blur" role="toolbar" aria-label="Dock">
        {dock.map(({ key, label, Icon, tone, mine }) => (
          <div key={key} className="flex flex-col items-center gap-1">
            <motion.button
              ref={mine ? icon : undefined}
              type="button"
              aria-label={mine ? (minimized ? `Restore ${label}` : label) : label}
              onClick={mine && minimized ? () => toggle(false) : undefined}
              whileHover={{ y: -6, scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              className="flex items-center justify-center rounded-xl text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              style={{ width: ICON, height: ICON, background: `var(--chart-${tone})` }}
            >
              <Icon className="size-5" aria-hidden />
            </motion.button>
            <span className={cn("size-1 rounded-full", mine ? "bg-foreground/60" : "bg-transparent")} />
          </div>
        ))}
      </div>
      <span className="sr-only" aria-live="polite">{done ? `${title} minimized to the dock` : ""}</span>
    </div>
  );
}
